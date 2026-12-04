/**
 * Hope, Inc. ERP — System Administration Server Actions
 *
 * Exposes server actions for user approvals, blocking/unblocking, role assignment,
 * RBAC rights modifications, and audit log inspection.
 */
'use server'

import { revalidatePath } from 'next/cache'
import {
  approveUserSchema,
  setUserBlockStatusSchema,
  setUserRoleSchema,
  setUserRightsSchema,
  auditLogQuerySchema,
  applyUserPresetSchema,
  ApproveUserInput,
  SetUserBlockStatusInput,
  SetUserRoleInput,
  SetUserRightsInput,
  AuditLogQueryInput,
  ApplyUserPresetInput,
} from '@/lib/validations/admin.schema'
import {
  approveUserAccount,
  setUserBlockStatus,
  setUserRole,
  setUserRights,
  getAuditLogs,
  applyUserRolePreset,
} from '@/lib/services/admin.service'

/**
 * Server action to approve a pending user account.
 * Requires Admin or Superadmin role.
 */
export async function approveUserAction(raw: { userId: string } | string) {
  const payload = typeof raw === 'string' ? { userId: raw } : raw
  const parsed = approveUserSchema.safeParse({ ...payload, role: 'user' })
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Invalid user ID' }
  }

  try {
    const res = await approveUserAccount(parsed.data)
    revalidatePath('/dashboard/admin/rights')
    revalidatePath('/dashboard')
    return { success: true, message: res.message }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to approve user'
    return { success: false, error: message }
  }
}

/**
 * Server action to block or unblock a user account.
 * Enforces safety protections (cannot block self, last superadmin, or superadmin by admin).
 */
export async function setUserBlockStatusAction(raw: SetUserBlockStatusInput) {
  const parsed = setUserBlockStatusSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid block parameters',
    }
  }

  try {
    const res = await setUserBlockStatus(
      parsed.data.userId,
      parsed.data.isBlocked,
      parsed.data.reason
    )
    revalidatePath('/dashboard/admin/rights')
    revalidatePath('/dashboard')
    return { success: true, message: res.message }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update block status'
    return { success: false, error: message }
  }
}

/**
 * Server action to update a user's system role tier ('user' | 'admin' | 'superadmin').
 * Strictly guarded: only Superadmin can alter roles.
 */
export async function setUserRoleAction(raw: {
  userId: string
  role: 'user' | 'admin' | 'superadmin'
}) {
  const parsed = setUserRoleSchema.safeParse(raw)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Invalid role payload' }
  }

  try {
    const res = await setUserRole(parsed.data)
    revalidatePath('/dashboard/admin/rights')
    revalidatePath('/dashboard')
    return { success: true, message: res.message }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update user role'
    return { success: false, error: message }
  }
}

/**
 * Server action to set granular permission right codes for a user.
 */
export async function setUserRightsAction(raw: { userId: string; rights: string[] }) {
  const parsed = setUserRightsSchema.safeParse({ ...raw, modules: [] })
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Invalid rights payload' }
  }

  try {
    const res = await setUserRights(parsed.data)
    revalidatePath('/dashboard/admin/rights')
    revalidatePath('/dashboard')
    return { success: true, message: res.message }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save permissions'
    return { success: false, error: message }
  }
}

/**
 * Server action to apply a full departmental preset bundle to a user in 1 click.
 */
export async function applyUserPresetAction(raw: ApplyUserPresetInput) {
  const parsed = applyUserPresetSchema.safeParse(raw)
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.issues[0]?.message || 'Invalid preset selection' }
  }

  try {
    const res = await applyUserRolePreset(parsed.data)
    revalidatePath('/dashboard/admin/rights')
    revalidatePath('/dashboard')
    return {
      success: true as const,
      appliedRole: res.appliedRole,
      appliedRights: res.appliedRights,
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to apply department preset'
    return { success: false as const, error: message }
  }
}

/**
 * Server action to query system audit logs. Strictly Superadmin only.
 */
export async function fetchAuditLogsAction(query: AuditLogQueryInput) {
  const parsed = auditLogQuerySchema.safeParse(query)
  if (!parsed.success) {
    return { success: false, error: 'Invalid query filters for audit log' }
  }

  try {
    const logs = await getAuditLogs(parsed.data)
    return { success: true, data: logs }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load audit logs'
    return { success: false, error: message }
  }
}
