import { getEmployees, getJobs, getDepartments } from '@/lib/services/hr.service'
import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { hrListQuerySchema } from '@/lib/validations/hr.schema'
import EmployeeManager from './EmployeeManager'

export const dynamic = 'force-dynamic'

interface PageProps {
  searchParams: Promise<{ q?: string; status?: string; page?: string; limit?: string }>
}

export default async function EmployeesPage({ searchParams }: PageProps) {
  const resolved = await searchParams
  const query = hrListQuerySchema.parse({
    ...resolved,
    limit: resolved.limit ? Number(resolved.limit) : 100,
  })

  const [result, jobsRes, deptsRes, authContext] = await Promise.all([
    getEmployees(query),
    getJobs({ status: 'Active', limit: 200 }),
    getDepartments({ status: 'Active', limit: 200 }),
    getCurrentAuthUserContext(),
  ])

  return (
    <EmployeeManager
      initialEmployees={result.employees}
      total={result.total}
      canViewSensitive={result.canViewSensitive}
      jobs={jobsRes.jobs}
      departments={deptsRes.departments}
      role={authContext?.profile?.role ?? 'user'}
      rights={authContext?.rights ?? []}
      initialQuery={query.q ?? ''}
      initialStatus={query.status}
    />
  )
}