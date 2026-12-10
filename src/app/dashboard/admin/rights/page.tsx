import { createClient } from '@/lib/supabase/server'
import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { getUsersList, getAuditLogs } from '@/lib/services/admin.service'
import AdminRightsManager from './AdminRightsManager'

export default async function AdminRightsPage() {
  const supabase = await createClient()
  const ctx = await getCurrentAuthUserContext()
  const role = ctx?.actualRole ?? ctx?.profile?.role ?? 'user'

  const [
    users,
    { data: catalog },
    { data: allUserRights },
    auditLogs,
    { data: roleRequests, error: roleRequestsError },
    { data: rolePresets, error: rolePresetsError },
  ] = await Promise.all([
    getUsersList(),
    supabase.from('right_catalog').select('*').order('module_code').order('right_code'),
    supabase.from('user_right').select('user_id, right_code'),
    role === 'superadmin' ? getAuditLogs({ limit: 200 }) : Promise.resolve(null),
    (supabase as any)
      .from('role_request')
      .select('*, requester:user_id(id, email, firstname, lastname, role, status)')
      .order('created_at', { ascending: false })
      .limit(100),
    (supabase as any).from('role_preset').select('role_key, right_code'),
  ])

  if (roleRequestsError) {
    console.error('[AdminRightsPage] Failed to load role_request:', roleRequestsError.message)
  }
  if (rolePresetsError) {
    console.error('[AdminRightsPage] Failed to load role_preset:', rolePresetsError.message)
  }

  const userRightsMap: Record<string, string[]> = {}
  for (const row of allUserRights ?? []) {
    userRightsMap[row.user_id] = userRightsMap[row.user_id] || []
    userRightsMap[row.user_id].push(row.right_code)
  }

  const presetMap: Record<string, string[]> = {}
  for (const row of rolePresets ?? []) {
    presetMap[row.role_key] = presetMap[row.role_key] || []
    presetMap[row.role_key].push(row.right_code)
  }

  return (
    <AdminRightsManager
      users={users ?? []}
      catalog={catalog ?? []}
      userRightsMap={userRightsMap}
      auditLogs={auditLogs}
      roleRequests={roleRequests ?? []}
      rolePresets={presetMap}
      currentRole={role}
      currentUserId={ctx?.profile?.id}
    />
  )
}