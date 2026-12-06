import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { createClient } from '@/lib/supabase/server'
import ReportsManager from './ReportsManager'

export default async function ReportsPage() {
  const ctx = await getCurrentAuthUserContext()
  const supabase = await createClient()

  const effectiveRole = ctx?.profile?.role ?? 'user'
  const rights = ctx?.rights ?? []

  const [
    { data: employees },
    { data: salesAsc },
    { data: salesDesc },
  ] = await Promise.all([
    supabase
      .from('employee')
      .select('empno, firstname, lastname')
      .order('lastname', { ascending: true }),
    supabase
      .from('sales')
      .select('salesdate')
      .eq('is_deleted', false)
      .order('salesdate', { ascending: true })
      .limit(1),
    supabase
      .from('sales')
      .select('salesdate')
      .eq('is_deleted', false)
      .order('salesdate', { ascending: false })
      .limit(1),
  ])

  const dateBounds = {
    minDate: salesAsc?.[0]?.salesdate ? String(salesAsc[0].salesdate) : '2024-01-01',
    maxDate: salesDesc?.[0]?.salesdate ? String(salesDesc[0].salesdate) : new Date().toISOString().split('T')[0],
  }

  return (
    <ReportsManager
      effectiveRole={effectiveRole}
      rights={rights}
      employees={employees ?? []}
      dateBounds={dateBounds}
    />
  )
}