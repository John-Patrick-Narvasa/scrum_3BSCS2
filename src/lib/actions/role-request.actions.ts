'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getCurrentAuthUserContext, ROLE_PRESETS } from '@/lib/services/auth.service'
import { isRequestableRoleActive } from '@/lib/utils/role-request'
import { sendEmail } from '@/lib/services/email.service'
import {
  assertAdminOrSuperadmin,
  approveUserAccount,
  setUserRights,
  setUserRole,
} from '@/lib/services/admin.service'

const REQUESTABLE_ROLES = [
  'CUST_ADMIN',
  'HR_ADMIN',
  'PROD_ADMIN',
  'SALES_ADMIN',
  'SYSTEM_ADMIN',
  'SUPERADMIN',
] as const

export type RequestableRoleKey = (typeof REQUESTABLE_ROLES)[number]

const submitRoleRequestSchema = z.object({
  requestedRoles: z
    .array(z.enum(REQUESTABLE_ROLES))
    .min(1, 'Select at least one role to request.'),
  reason: z
    .string()
    .trim()
    .min(3, 'Please provide a brief reason (at least 3 characters).')
    .max(500, 'Reason cannot exceed 500 characters.'),
})

const reviewRoleRequestSchema = z.object({
  requestId: z.string().uuid('Invalid request ID.'),
  decision: z.enum(['approved', 'rejected']),
  grantedRights: z.array(z.string()).default([]),
  activatePendingUser: z.boolean().default(false),
  decisionNote: z.string().trim().max(500).optional(),
})

export async function getPresetRightsForRoles(roles: string[]): Promise<string[]> {
  const set = new Set<string>()
  for (const r of roles) {
    const preset = ROLE_PRESETS[r === 'SYSTEM_ADMIN' ? 'ADMIN' : r]
    if (preset?.rights) {
      for (const right of preset.rights) set.add(right)
    }
  }
  return Array.from(set)
}

export async function submitRoleRequestAction(input: {
  requestedRoles: RequestableRoleKey[]
  reason: string
}) {
  const parsed = submitRoleRequestSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid access request.',
    }
  }

  try {
    const ctx = await getCurrentAuthUserContext()
    if (!ctx?.user || !ctx.profile) {
      return { success: false, error: 'Authentication required.' }
    }
    if (ctx.profile.status === 'blocked') {
      return { success: false, error: 'Blocked accounts cannot submit access requests.' }
    }
    if (ctx.profile.status !== 'active') {
      return {
        success: false,
        error: 'Pending accounts cannot submit role requests until approved by an administrator.',
      }
    }

    const alreadyActive = parsed.data.requestedRoles.filter((r) =>
      isRequestableRoleActive(r, ctx.actualRole ?? ctx.profile.role, ctx.rights ?? [])
    )
    if (alreadyActive.length > 0) {
      return {
        success: false,
        error: `You already hold active access for: ${alreadyActive.join(', ')}.`,
      }
    }

    const supabase = await createClient()
    const { data: requestId, error } = await (supabase as any).rpc('submit_role_request', {
      p_requested_roles: parsed.data.requestedRoles,
      p_reason: parsed.data.reason,
    })

    if (error) {
      return { success: false, error: error.message }
    }

    // Notify active superadmin(s) via email
    try {
      const serviceClient = createServiceClient()
      const { data: superadmins } = await serviceClient
        .from('app_user')
        .select('email, firstname, lastname')
        .eq('role', 'superadmin')
        .eq('status', 'active')

      const recipients = (superadmins ?? [])
        .map((s) => s.email)
        .filter((e): e is string => Boolean(e))

      if (recipients.length > 0) {
        const requesterName =
          [ctx.profile.firstname, ctx.profile.lastname].filter(Boolean).join(' ') ||
          ctx.profile.email
        const rolesList = parsed.data.requestedRoles.join(', ')
        await Promise.allSettled(
          recipients.map((to) =>
            sendEmail({
              to,
              subject: `Hope, Inc. ERP — New Access Request from ${requesterName}`,
              html: `
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; background: #ffffff;">
                  <h2 style="color: #1F5B34; margin-top: 0;">New Role / Access Request</h2>
                  <p style="color: #374151; font-size: 14px; line-height: 1.6;">
                    <strong>${requesterName}</strong> (${ctx.profile.email}) has submitted an access request.
                  </p>
                  <p style="color: #374151; font-size: 14px; line-height: 1.6;">
                    <strong>Requested Role(s):</strong> ${rolesList}<br />
                    <strong>Reason:</strong> ${parsed.data.reason}
                  </p>
                  <p style="color: #6B7280; font-size: 12px;">
                    Please sign in to Hope, Inc. ERP &rarr; User Management &rarr; Access Requests to review and approve or reject this request.
                  </p>
                </div>
              `,
              text: `New Access Request from ${requesterName} (${ctx.profile.email})\nRequested Role(s): ${rolesList}\nReason: ${parsed.data.reason}\n\nReview in User Management -> Access Requests.`,
            })
          )
        )
      }
    } catch (emailErr) {
      console.error('[AccessRequest] Superadmin email notification failed:', emailErr)
    }

    revalidatePath('/dashboard/settings')
    revalidatePath('/dashboard/admin/rights')
    revalidatePath('/dashboard', 'layout')
    return {
      success: true,
      requestId,
      message: 'Access request submitted. Administrators have been notified.',
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to submit access request.',
    }
  }
}

export async function cancelRoleRequestAction(requestId: string) {
  try {
    const ctx = await getCurrentAuthUserContext()
    if (!ctx?.user) return { success: false, error: 'Authentication required.' }

    const supabase = await createClient()
    const { error } = await (supabase as any)
      .from('role_request')
      .update({ status: 'cancelled', decided_at: new Date().toISOString() })
      .eq('id', requestId)
      .eq('user_id', ctx.user.id)
      .eq('status', 'pending')

    if (error) return { success: false, error: error.message }

    revalidatePath('/dashboard/settings')
    revalidatePath('/dashboard/admin/rights')
    return { success: true, message: 'Access request cancelled.' }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to cancel access request.',
    }
  }
}

export async function getMyRoleRequestsAction() {
  try {
    const ctx = await getCurrentAuthUserContext()
    if (!ctx?.user) return { success: false, requests: [] as any[] }

    const supabase = await createClient()
    const { data, error } = await (supabase as any)
      .from('role_request')
      .select('*')
      .eq('user_id', ctx.user.id)
      .order('created_at', { ascending: false })
      .limit(10)

    if (error) return { success: false, requests: [] as any[], error: error.message }
    return { success: true, requests: data ?? [] }
  } catch {
    return { success: false, requests: [] as any[] }
  }
}

export async function getMyNotificationsAction() {
  try {
    const ctx = await getCurrentAuthUserContext()
    if (!ctx?.user) return { success: false, notifications: [] as any[], unreadCount: 0 }

    const supabase = await createClient()
    const { data, error } = await (supabase as any)
      .from('notification')
      .select('*')
      .eq('recipient_id', ctx.user.id)
      .order('created_at', { ascending: false })
      .limit(20)

    if (error) return { success: false, notifications: [] as any[], unreadCount: 0 }
    const list = data ?? []
    const unreadCount = list.filter((n: any) => !n.read_at).length
    return { success: true, notifications: list, unreadCount }
  } catch {
    return { success: false, notifications: [] as any[], unreadCount: 0 }
  }
}

export async function markNotificationReadAction(notificationId?: string) {
  try {
    const ctx = await getCurrentAuthUserContext()
    if (!ctx?.user) return { success: false }

    const supabase = await createClient()
    let query = (supabase as any)
      .from('notification')
      .update({ read_at: new Date().toISOString() })
      .eq('recipient_id', ctx.user.id)
      .is('read_at', null)

    if (notificationId) {
      query = query.eq('id', notificationId)
    }

    await query
    revalidatePath('/dashboard', 'layout')
    return { success: true }
  } catch {
    return { success: false }
  }
}

export async function reviewRoleRequestAction(input: {
  requestId: string
  decision: 'approved' | 'rejected'
  grantedRights?: string[]
  activatePendingUser?: boolean
  decisionNote?: string
}) {
  const parsed = reviewRoleRequestSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid review payload.',
    }
  }

  try {
    const caller = await assertAdminOrSuperadmin()
    const callerRole = caller.actualRole ?? caller.profile?.role
    const supabase = await createClient()

    const { data: reqRow, error: fetchErr } = await (supabase as any)
      .from('role_request')
      .select('*')
      .eq('id', parsed.data.requestId)
      .single()

    if (fetchErr || !reqRow) {
      return { success: false, error: 'Access request not found.' }
    }
    if (reqRow.status !== 'pending') {
      return { success: false, error: `Request is already ${reqRow.status}.` }
    }

    const requestedRoles: string[] = reqRow.requested_roles ?? []
    const requiresSuperadmin =
      requestedRoles.includes('SYSTEM_ADMIN') || requestedRoles.includes('SUPERADMIN')

    if (requiresSuperadmin && callerRole !== 'superadmin') {
      return {
        success: false,
        error: 'Only Superadmin can review System Admin or Superadmin requests.',
      }
    }

    if (parsed.data.decision === 'approved') {
      const { data: targetUser, error: userErr } = await supabase
        .from('app_user')
        .select('id, role, status, email')
        .eq('id', reqRow.user_id)
        .single()

      if (userErr || !targetUser) {
        return { success: false, error: 'Target user account not found.' }
      }

      if (targetUser.status === 'blocked') {
        return {
          success: false,
          error: 'Blocked accounts cannot be auto-unblocked via access requests.',
        }
      }

      if (targetUser.status === 'pending') {
        if (!parsed.data.activatePendingUser) {
          return {
            success: false,
            error: 'Check "Activate pending account" to approve a pending user.',
          }
        }
        await approveUserAccount({ userId: targetUser.id, role: targetUser.role as 'user' | 'admin' | 'superadmin' })
      }

      // Apply System Role elevation if Superadmin approved SYSTEM_ADMIN / SUPERADMIN
      if (callerRole === 'superadmin') {
        if (requestedRoles.includes('SUPERADMIN') && targetUser.role !== 'superadmin') {
          await setUserRole({ userId: targetUser.id, role: 'superadmin' })
        } else if (
          requestedRoles.includes('SYSTEM_ADMIN') &&
          targetUser.role === 'user'
        ) {
          await setUserRole({ userId: targetUser.id, role: 'admin' })
        }
      }

      // Apply granular rights via setUserRights (only for active accounts)
      await setUserRights({
        userId: targetUser.id,
        modules: [],
        rights: parsed.data.grantedRights,
      })
    }

    const { error: updErr } = await (supabase as any)
      .from('role_request')
      .update({
        status: parsed.data.decision,
        decided_by: caller.user.id,
        decided_at: new Date().toISOString(),
        decision_note: parsed.data.decisionNote || null,
        granted_rights:
          parsed.data.decision === 'approved' ? parsed.data.grantedRights : null,
      })
      .eq('id', parsed.data.requestId)

    if (updErr) {
      return { success: false, error: updErr.message }
    }

    // Best-effort notification back to requester
    try {
      const serviceClient = createServiceClient()
      await (serviceClient as any).from('notification').insert({
        recipient_id: reqRow.user_id,
        type:
          parsed.data.decision === 'approved'
            ? 'ROLE_REQUEST_APPROVED'
            : 'ROLE_REQUEST_REJECTED',
        payload: {
          request_id: reqRow.id,
          requested_roles: requestedRoles,
          decision: parsed.data.decision,
          decision_note: parsed.data.decisionNote ?? '',
        },
      })
    } catch {
      // Ignore if service role key is not configured in local dev
    }

    revalidatePath('/dashboard/admin/rights')
    revalidatePath('/dashboard/settings')
    revalidatePath('/dashboard', 'layout')
    return {
      success: true,
      message: `Access request ${parsed.data.decision}.`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to review access request.',
    }
  }
}
