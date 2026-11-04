import {
  getEmployeeJobHistory,
  getEmployees,
  getJobs,
  getDepartments,
} from '@/lib/services/hr.service'
import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { jobHistoryQuerySchema } from '@/lib/validations/hr.schema'
import JobHistoryManager from './JobHistoryManager'

interface PageProps {
  searchParams: Promise<{ q?: string; status?: string; empNo?: string; limit?: string }>
}

export default async function JobHistoryPage({ searchParams }: PageProps) {
  const resolved = await searchParams
  const query = jobHistoryQuerySchema.parse({
    ...resolved,
    limit: resolved.limit ? Number(resolved.limit) : 100,
  })

  const [historyRes, empRes, jobRes, deptRes, authContext] = await Promise.all([
    getEmployeeJobHistory(query),
    getEmployees({ status: 'Active', limit: 100 }),
    getJobs({ status: 'Active' }),
    getDepartments({ status: 'Active' }),
    getCurrentAuthUserContext(),
  ])

  return (
    <JobHistoryManager
      initialRecords={historyRes.records}
      total={historyRes.total}
      canViewSensitive={historyRes.canViewSensitive}
      employees={empRes.employees}
      jobs={jobRes.jobs}
      departments={deptRes.departments}
      role={authContext?.profile?.role ?? 'user'}
      rights={authContext?.rights ?? []}
      initialQuery={query.q ?? ''}
      initialStatus={query.status}
    />
  )
}