import { getDepartments } from '@/lib/services/hr.service'
import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { hrListQuerySchema } from '@/lib/validations/hr.schema'
import DepartmentManager from './DepartmentManager'

export const dynamic = 'force-dynamic'

interface PageProps {
  searchParams: Promise<{ q?: string; status?: string; limit?: string }>
}

export default async function DepartmentsPage({ searchParams }: PageProps) {
  const resolved = await searchParams
  const query = hrListQuerySchema.parse({
    ...resolved,
    limit: resolved.limit ? Number(resolved.limit) : 100,
  })

  const [result, authContext] = await Promise.all([
    getDepartments(query),
    getCurrentAuthUserContext(),
  ])

  return (
    <DepartmentManager
      initialDepartments={result.departments}
      total={result.total}
      role={authContext?.profile?.role ?? 'user'}
      rights={authContext?.rights ?? []}
      initialQuery={query.q ?? ''}
      initialStatus={query.status}
    />
  )
}