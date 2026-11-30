import { getEmployees } from '@/lib/services/hr.service'
import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { hrListQuerySchema } from '@/lib/validations/hr.schema'
import EmployeeManager from './EmployeeManager'

interface PageProps {
  searchParams: Promise<{ q?: string; status?: string; page?: string; limit?: string }>
}

export default async function EmployeesPage({ searchParams }: PageProps) {
  const resolved = await searchParams
  const query = hrListQuerySchema.parse({
    ...resolved,
    limit: resolved.limit ? Number(resolved.limit) : 100,
  })

  const [result, authContext] = await Promise.all([
    getEmployees(query),
    getCurrentAuthUserContext(),
  ])

  return (
    <EmployeeManager
      initialEmployees={result.employees}
      total={result.total}
      canViewSensitive={result.canViewSensitive}
      role={authContext?.profile?.role ?? 'user'}
      rights={authContext?.rights ?? []}
      initialQuery={query.q ?? ''}
      initialStatus={query.status}
    />
  )
}