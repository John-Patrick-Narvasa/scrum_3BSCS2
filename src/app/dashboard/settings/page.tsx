import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import SettingsManager from './SettingsManager'

export default async function SettingsPage() {
  const ctx = await getCurrentAuthUserContext()

  if (!ctx || !ctx.user) {
    redirect('/auth/login')
  }

  const supabase = await createClient()
  const { data: catalog } = await supabase
    .from('right_catalog')
    .select('module_code, right_code, description')
    .order('module_code')
    .order('right_code')

  const fullName = [ctx.profile?.firstname, ctx.profile?.lastname].filter(Boolean).join(' ')

  return (
    <SettingsManager
      userEmail={ctx.user.email ?? ''}
      fullName={fullName}
      effectiveRole={ctx.profile?.role ?? 'user'}
      actualRole={ctx.actualRole ?? 'user'}
      modules={ctx.modules ?? []}
      rights={ctx.rights ?? []}
      catalog={catalog ?? []}
      hasPassword={ctx.hasPassword ?? true}
      hasGoogleOAuth={ctx.hasGoogleOAuth ?? false}
    />
  )
}
