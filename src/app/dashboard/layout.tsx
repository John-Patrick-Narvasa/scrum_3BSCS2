// ============================================================================
// DASHBOARD LAYOUT
// Refactored per Clarified Logic Flow 2:
//   - When credentials are valid, the user proceeds to dashboard.
//   - If account is 'blocked' -> redirected to login with error.
//   - If account is 'pending' -> ALLOWED to view dashboard in [pending state].
// ============================================================================
import { redirect } from 'next/navigation'
import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import DashboardShell from '@/components/DashboardShell'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const ctx = await getCurrentAuthUserContext()

  if (!ctx?.user || !ctx.profile) {
    redirect('/auth/login')
  }

  // Blocked accounts are denied access
  if (ctx.profile.status === 'blocked') {
    redirect('/auth/login?error=Your+account+has+been+blocked+by+an+administrator.')
  }

  // NOTE: If ctx.profile.status === 'pending', we do NOT redirect away!
  // The user proceeds to dashboard in [pending state] with restricted RLS & pending banner.
  const fullName = `${ctx.profile.firstname ?? ''} ${ctx.profile.lastname ?? ''}`.trim()

  return (
    <DashboardShell
      userEmail={ctx.profile.email}
      fullName={fullName}
      effectiveRole={ctx.profile.role}
      actualRole={ctx.actualRole}
      previewPreset={ctx.previewPreset}
      rights={ctx.rights}
      accountStatus={ctx.profile.status}
      hasPassword={ctx.hasPassword ?? true}
    >
      {children}
    </DashboardShell>
  )
}
