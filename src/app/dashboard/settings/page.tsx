import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { getMyRoleRequestsAction } from '@/lib/actions/role-request.actions'
import { redirect } from 'next/navigation'
import SettingsManager from './SettingsManager'

export default async function SettingsPage() {
  const ctx = await getCurrentAuthUserContext()

  if (!ctx || !ctx.user) {
    redirect('/auth/login')
  }

  const fullName = [ctx.profile?.firstname, ctx.profile?.lastname].filter(Boolean).join(' ')
  const { requests } = await getMyRoleRequestsAction()

  return (
    <SettingsManager
      userEmail={ctx.user.email ?? ''}
      fullName={fullName}
      effectiveRole={ctx.profile?.role ?? 'user'}
      actualRole={ctx.actualRole ?? 'user'}
      accountStatus={ctx.profile?.status ?? 'pending'}
      modules={ctx.modules ?? []}
      rights={ctx.rights ?? []}
      hasPassword={ctx.hasPassword ?? true}
      hasGoogleOAuth={ctx.hasGoogleOAuth ?? false}
      initialRequests={requests}
    />
  )
}
