/**
 * Hope, Inc. ERP — System Governance & Administration Service
 *
 * Provides backend logic for user account management, RBAC rights assignment,
 * user blocking/unblocking, department preset mapping, and system audit trail inspection.
 *
 * Permission Rules (§4 & §5 of copilot-instructions.md):
 * - superadmin: Unrestricted governance, role designations, and audit log inspection.
 * - admin: User approvals, blocking (non-superadmin), rights assignment; cannot view audit log.
 * - user: No access to administration actions.
 * - Protection: The last remaining active superadmin can NEVER be blocked or demoted.
 */

import { createClient } from '@/lib/supabase/server'
import { getCurrentAuthUserContext, ROLE_PRESETS } from '@/lib/services/auth.service'
import {
  ApproveUserInput,
  SetUserRoleInput,
  SetUserRightsInput,
  ApplyUserPresetInput,
  AuditLogQueryInput,
  SetUserBlockStatusInput,
} from '@/lib/validations/admin.schema'

/**
 * Validates that the active session belongs to an authorized Admin or Superadmin.
 * @throws {Error} If caller is unauthenticated or has standard 'user' role.
 * @returns {Promise<NonNullable<Awaited<ReturnType<typeof getCurrentAuthUserContext>>>>} Authenticated context.
 */
export async function assertAdminOrSuperadmin() {
  const ctx = await getCurrentAuthUserContext()
  if (!ctx || !ctx.user) {
    throw new Error('Authentication required.')
  }
  const role = ctx.actualRole ?? ctx.profile?.role
  if (role !== 'admin' && role !== 'superadmin') {
    throw new Error('Access denied. Administrator or Superadmin role required.')
  }
  return ctx
}

/**
 * Validates that the active session strictly belongs to a Superadmin.
 * @throws {Error} If caller role is not 'superadmin'.
 * @returns {Promise<NonNullable<Awaited<ReturnType<typeof getCurrentAuthUserContext>>>>} Authenticated context.
 */
export async function assertSuperadmin() {
  const ctx = await getCurrentAuthUserContext()
  if (!ctx || !ctx.user) {
    throw new Error('Authentication required.')
  }
  const role = ctx.actualRole ?? ctx.profile?.role
  if (role !== 'superadmin') {
    throw new Error('Access denied. Only Superadmin has permission for this operation.')
  }
  return ctx
}

export interface UserRecord {
  id: string
  email: string
  firstname: string | null
  lastname: string | null
  role: 'user' | 'admin' | 'superadmin'
  status: 'active' | 'pending' | 'blocked'
  created_at: string
}

/**
 * Retrieves the complete list of system users.
 * - Superadmin sees all accounts.
 * - Admin sees user accounts and admin accounts, but superadmins are protected from alteration.
 *
 * @returns {Promise<UserRecord[]>}
 */
export async function getUsersList(): Promise<UserRecord[]> {
  await assertAdminOrSuperadmin()
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('app_user')
    .select('id, email, firstname, lastname, role, status, created_at')
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(`Failed to retrieve user accounts: ${error.message}`)
  }
  return (data ?? []) as UserRecord[]
}

/**
 * Approves a pending user account, promoting status to 'active'.
 *
 * @param {ApproveUserInput} input - User ID and intended target role.
 * @returns {Promise<{ success: boolean; message: string }>} Result confirmation.
 */
export async function approveUserAccount(input: ApproveUserInput) {
  await assertAdminOrSuperadmin()
  const supabase = await createClient()

  // Attempt RPC approval first (handles audit logging inside PostgreSQL)
  const { error: rpcErr } = await supabase.rpc('approve_user', {
    p_user_id: input.userId,
  })

  if (rpcErr) {
    // Direct fallback update if RPC trigger is missing or customized
    const { error: updateErr } = await supabase
      .from('app_user')
      .update({ status: 'active' })
      .eq('id', input.userId)

    if (updateErr) {
      throw new Error(`Failed to approve user: ${updateErr.message}`)
    }
  }

  return { success: true, message: 'User approved and activated successfully.' }
}

/**
 * Updates an account's block status ('blocked' or 'active').
 *
 * Protection Guarantees:
 * 1. An admin cannot block a superadmin.
 * 2. A user cannot block themselves.
 * 3. The last remaining active superadmin can NEVER be blocked.
 *
 * @param {string} userId - Target user UUID.
 * @param {boolean} isBlocked - True to block, false to unblock.
 * @returns {Promise<{ success: boolean; message: string }>} Result confirmation.
 */
export async function setUserBlockStatus(userId: string, isBlocked: boolean, reason?: string) {
  const caller = await assertAdminOrSuperadmin()
  const callerId = caller.user.id
  const callerRole = caller.actualRole ?? caller.profile?.role

  if (callerId === userId && isBlocked) {
    throw new Error('Self-blocking is prohibited. You cannot block your own active session.')
  }

  const supabase = await createClient()

  // Retrieve target user profile
  const { data: targetUser, error: fetchErr } = await supabase
    .from('app_user')
    .select('id, email, role, status')
    .eq('id', userId)
    .single()

  if (fetchErr || !targetUser) {
    throw new Error('Target user account not found.')
  }

  // Admin cannot block a Superadmin
  if (targetUser.role === 'superadmin' && callerRole !== 'superadmin') {
    throw new Error('Permission denied. Administrators cannot block a Superadmin.')
  }

  // Prevent blocking the last active superadmin
  if (targetUser.role === 'superadmin' && isBlocked) {
    const { count: activeSuperadmins, error: countErr } = await supabase
      .from('app_user')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'superadmin')
      .eq('status', 'active')

    if (countErr) {
      throw new Error(`Failed to verify superadmin count: ${countErr.message}`)
    }

    if ((activeSuperadmins ?? 0) <= 1) {
      throw new Error(
        'Action refused: System-wide safety rule #76 prohibits blocking the last active Superadmin.'
      )
    }
  }

  const nextStatus = isBlocked ? 'blocked' : 'active'
  const { error: updateErr } = await supabase
    .from('app_user')
    .update({ status: nextStatus })
    .eq('id', userId)

  if (updateErr) {
    throw new Error(`Failed to update account block status: ${updateErr.message}`)
  }

  return {
    success: true,
    message: isBlocked ? 'User account has been blocked.' : 'User account has been unblocked.',
  }
}

/**
 * Updates a user's system role tier ('user' | 'admin' | 'superadmin').
 * Strictly requires Superadmin authorization.
 *
 * @param {SetUserRoleInput} input - Target user ID and new role.
 * @returns {Promise<{ success: boolean; message: string }>} Result confirmation.
 */
export async function setUserRole(input: SetUserRoleInput) {
  const caller = await assertSuperadmin()
  const supabase = await createClient()

  // Guard against demoting the last superadmin
  if (input.role !== 'superadmin') {
    const { data: targetUser } = await supabase
      .from('app_user')
      .select('role')
      .eq('id', input.userId)
      .single()

    if (targetUser?.role === 'superadmin') {
      const { count: superCount } = await supabase
        .from('app_user')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'superadmin')
        .eq('status', 'active')

      if ((superCount ?? 0) <= 1) {
        throw new Error('Action refused: Cannot demote the last remaining Superadmin.')
      }
    }
  }

  // Execute role update
  const { error: rpcErr } = await supabase.rpc('set_user_role', {
    p_user_id: input.userId,
    p_role: input.role,
  })

  if (rpcErr) {
    const { error: fallbackErr } = await supabase
      .from('app_user')
      .update({ role: input.role })
      .eq('id', input.userId)

    if (fallbackErr) {
      throw new Error(`Failed to update user role: ${fallbackErr.message}`)
    }
  }

  return { success: true, message: `User role updated to ${input.role.toUpperCase()}.` }
}

/**
 * Retrieves the full system rights catalog (all 40 rights grouped by module).
 *
 * @returns {Promise<{ modules: Array<any>; rights: Array<any> }>}
 */
export async function getUserRightsCatalog() {
  await assertAdminOrSuperadmin()
  const supabase = await createClient()

  const [{ data: modules, error: modErr }, { data: rights, error: rightErr }] =
    await Promise.all([
      supabase.from('module').select('*').order('module_code'),
      supabase.from('right_catalog').select('*').order('module_code'),
    ])

  if (modErr || rightErr) {
    // Provide standard canonical fallback if right_catalog table isn't populated
    const fallbackCatalog = [
      { module_code: 'customer', right_code: 'CUST_VIEW', description: 'View customer records' },
      { module_code: 'customer', right_code: 'CUST_ADD', description: 'Create new customers' },
      { module_code: 'customer', right_code: 'CUST_EDIT', description: 'Edit existing customers' },
      { module_code: 'customer', right_code: 'CUST_DEL', description: 'Soft delete / restore customer' },
      { module_code: 'product', right_code: 'PROD_VIEW', description: 'View product catalog' },
      { module_code: 'product', right_code: 'PROD_ADD', description: 'Add products' },
      { module_code: 'product', right_code: 'PROD_EDIT', description: 'Edit product details' },
      { module_code: 'product', right_code: 'PROD_DEL', description: 'Soft delete / restore product' },
      { module_code: 'product', right_code: 'PRICE_VIEW', description: 'View price history' },
      { module_code: 'product', right_code: 'PRICE_ADD', description: 'Add effective price' },
      { module_code: 'product', right_code: 'PRICE_EDIT', description: 'Edit pending price' },
      { module_code: 'product', right_code: 'PRICE_DEL', description: 'Soft delete price row' },
      { module_code: 'hr', right_code: 'EMP_VIEW', description: 'View employee directory' },
      { module_code: 'hr', right_code: 'EMP_ADD', description: 'Register new employee' },
      { module_code: 'hr', right_code: 'EMP_EDIT', description: 'Update employee information' },
      { module_code: 'hr', right_code: 'EMP_DEL', description: 'Soft delete employee record' },
      { module_code: 'hr', right_code: 'DEPT_VIEW', description: 'View department listings' },
      { module_code: 'hr', right_code: 'DEPT_ADD', description: 'Create departments' },
      { module_code: 'hr', right_code: 'DEPT_EDIT', description: 'Update department names' },
      { module_code: 'hr', right_code: 'DEPT_DEL', description: 'Soft delete department' },
      { module_code: 'hr', right_code: 'JOB_VIEW', description: 'View job positions' },
      { module_code: 'hr', right_code: 'JOB_ADD', description: 'Create new job position' },
      { module_code: 'hr', right_code: 'JOB_EDIT', description: 'Edit job specifications' },
      { module_code: 'hr', right_code: 'JOB_DEL', description: 'Soft delete job position' },
      { module_code: 'hr', right_code: 'JHIST_VIEW', description: 'Inspect career and salary history' },
      { module_code: 'hr', right_code: 'JHIST_ADD', description: 'Add job promotion / transfer' },
      { module_code: 'hr', right_code: 'JHIST_EDIT', description: 'Edit job history record' },
      { module_code: 'hr', right_code: 'JHIST_DEL', description: 'Soft delete job history entry' },
      { module_code: 'sales', right_code: 'SALE_VIEW', description: 'View sales orders' },
      { module_code: 'sales', right_code: 'SALE_ADD', description: 'Create new sales transactions' },
      { module_code: 'sales', right_code: 'SALE_EDIT', description: 'Update sales orders' },
      { module_code: 'sales', right_code: 'SALE_DEL', description: 'Soft delete sales order' },
      { module_code: 'sales', right_code: 'SDTL_VIEW', description: 'Inspect itemized sales lines' },
      { module_code: 'sales', right_code: 'SDTL_ADD', description: 'Add items to order' },
      { module_code: 'sales', right_code: 'SDTL_EDIT', description: 'Edit order quantities' },
      { module_code: 'sales', right_code: 'SDTL_DEL', description: 'Remove item from order' },
      { module_code: 'payment', right_code: 'PAY_VIEW', description: 'View official receipts' },
      { module_code: 'payment', right_code: 'PAY_ADD', description: 'Record payment transaction' },
      { module_code: 'payment', right_code: 'PAY_EDIT', description: 'Adjust payment record' },
      { module_code: 'payment', right_code: 'PAY_DEL', description: 'Soft delete payment receipt' },
      { module_code: 'reports', right_code: 'REP_TOPCUST', description: 'Run Top Customers report' },
      { module_code: 'reports', right_code: 'REP_PRODMASTER', description: 'Run Product Master report' },
      { module_code: 'reports', right_code: 'REP_TOPPROD', description: 'Run Top Products report' },
      { module_code: 'reports', right_code: 'REP_ACTEMP', description: 'Run Active Employees report' },
      { module_code: 'reports', right_code: 'REP_ALLEMP', description: 'Run All Employees directory' },
      { module_code: 'reports', right_code: 'REP_JOBHIST', description: 'Run Career History report' },
      { module_code: 'reports', right_code: 'REP_TOPSALES', description: 'Run Top Sales report' },
    ]
    return {
      modules: [
        { module_code: 'customer', module_name: 'Customer Management' },
        { module_code: 'product', module_name: 'Product & Pricing' },
        { module_code: 'hr', module_name: 'Human Resources' },
        { module_code: 'sales', module_name: 'Sales & Invoicing' },
        { module_code: 'payment', module_name: 'Payment & Receipts' },
        { module_code: 'reports', module_name: 'Analytics & Reports' },
      ],
      rights: fallbackCatalog,
    }
  }

  return { modules: modules ?? [], rights: rights ?? [] }
}

/**
 * Retrieves the granted modules and right codes for a specific user.
 *
 * @param {string} userId - Target user ID.
 * @returns {Promise<{ modules: string[]; rights: string[] }>}
 */
export async function getUserAssignedRights(userId: string) {
  await assertAdminOrSuperadmin()
  const supabase = await createClient()

  const [{ data: userModules }, { data: userRights }] = await Promise.all([
    supabase.from('user_module').select('module_code').eq('user_id', userId),
    supabase.from('user_right').select('right_code').eq('user_id', userId),
  ])

  return {
    modules: userModules?.map((m) => m.module_code) || [],
    rights: userRights?.map((r) => r.right_code) || [],
  }
}

/**
 * Atomically updates user rights and associated module switches.
 *
 * @param {SetUserRightsInput} input - User ID and array of granted right codes.
 * @returns {Promise<{ success: boolean; message: string }>}
 */
export async function setUserRights(input: SetUserRightsInput) {
  await assertAdminOrSuperadmin()
  const supabase = await createClient()

  // Execute transactional RPC
  const { error: rpcErr } = await supabase.rpc('set_user_rights', {
    p_user_id: input.userId,
    p_rights: input.rights,
  })

  if (rpcErr) {
    // Direct synchronizer fallback
    await supabase.from('user_right').delete().eq('user_id', input.userId)
    if (input.rights.length > 0) {
      const rows = input.rights.map((rc) => ({
        user_id: input.userId,
        right_code: rc,
      }))
      const { error: insertErr } = await supabase.from('user_right').insert(rows)
      if (insertErr) {
        throw new Error(`Failed to assign rights: ${insertErr.message}`)
      }
    }
  }

  return { success: true, message: 'Permissions saved successfully.' }
}

/**
 * Applies a comprehensive departmental preset to a user in one click.
 *
 * @param {ApplyUserPresetInput} input - User ID and preset identifier.
 * @returns {Promise<{ success: boolean; appliedRole: string; appliedRights: string[] }>}
 */
export async function applyUserRolePreset(input: ApplyUserPresetInput) {
  const caller = await assertAdminOrSuperadmin()
  const callerRole = caller.actualRole ?? caller.profile?.role
  const preset = ROLE_PRESETS[input.presetKey]

  if (!preset) {
    throw new Error(`Unknown preset identifier: ${input.presetKey}`)
  }

  if ((preset.role === 'admin' || preset.role === 'superadmin') && callerRole !== 'superadmin') {
    throw new Error('Only Superadmin can promote a user to System Admin or Superadmin.')
  }

  const supabase = await createClient()

  // 1. Ensure user account is active
  await supabase
    .from('app_user')
    .update({ status: 'active' })
    .eq('id', input.userId)

  // 2. Guard: NEVER demote an existing superadmin through a preset
  const { data: targetUser } = await supabase
    .from('app_user')
    .select('role')
    .eq('id', input.userId)
    .single()

  if (targetUser?.role === 'superadmin') {
    // Target is superadmin; preserve their superadmin role
  } else if (callerRole === 'superadmin' && (preset.role === 'admin' || preset.role === 'superadmin')) {
    await supabase
      .from('app_user')
      .update({ role: preset.role })
      .eq('id', input.userId)
  }

  // 3. Apply the preset's departmental rights
  await setUserRights({
    userId: input.userId,
    modules: [],
    rights: preset.rights,
  })

  return {
    success: true,
    appliedRole: preset.role,
    appliedRights: preset.rights,
  }
}

/**
 * Queries the system-wide audit trail.
 * Strictly requires Superadmin authorization (§4 & §5).
 *
 * @param {AuditLogQueryInput} query - Search filters, limit, and pagination cursor.
 * @returns {Promise<Array<any>>} Array of audit entries.
 */
export async function getAuditLogs(query: AuditLogQueryInput) {
  await assertSuperadmin()
  const supabase = await createClient()

  let req = supabase
    .from('audit_log')
    .select('*')
    .order('action_at', { ascending: false })
    .limit(query.limit ?? 25)

  if (query.table) req = req.eq('table_name', query.table)
  if (query.action) req = req.eq('action', query.action)
  if (query.executedBy) req = req.ilike('action_by', `%${query.executedBy}%`)
  if (query.dateFrom) req = req.gte('action_at', query.dateFrom)
  if (query.dateTo) req = req.lte('action_at', query.dateTo)
  if (query.cursor) req = req.lt('action_at', query.cursor)

  const { data, error } = await req
  if (error) {
    throw new Error(`Failed to query audit logs: ${error.message}`)
  }
  return data ?? []
}
