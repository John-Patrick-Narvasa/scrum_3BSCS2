import { createClient } from '@/lib/supabase/server'
import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { getUsersList, getAuditLogs } from '@/lib/services/admin.service'
import AdminRightsManager from './AdminRightsManager'

export default async function AdminRightsPage() {
  const supabase = await createClient()
  const ctx = await getCurrentAuthUserContext()
  const role = ctx?.profile?.role ?? 'user'

  const [users, { data: catalog }, { data: allUserRights }, auditLogs] = await Promise.all([
    getUsersList(),
    supabase.from('right_catalog').select('*').order('module_code').order('right_code'),
    supabase.from('user_right').select('user_id, right_code'),
    role === 'superadmin' ? getAuditLogs({ limit: 200 }) : Promise.resolve(null),
  ])

  const userRightsMap: Record<string, string[]> = {}
  for (const row of allUserRights ?? []) {
    userRightsMap[row.user_id] = userRightsMap[row.user_id] || []
    userRightsMap[row.user_id].push(row.right_code)
  }

  return (
    <AdminRightsManager
      users={users ?? []}
      catalog={catalog ?? []}
      userRightsMap={userRightsMap}
      auditLogs={auditLogs}
      currentRole={role}
      currentUserId={ctx?.profile?.id}
    />
  )
}