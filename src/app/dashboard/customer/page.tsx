import { getCustomers } from '@/lib/services/customer.service'
import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { customerQuerySchema } from '@/lib/validations/customer.schema'
import CustomerManager from './CustomerManager'

export const dynamic = 'force-dynamic'

interface PageProps {
  searchParams: Promise<{ q?: string; status?: string; page?: string; limit?: string }>
}

export default async function CustomerPage({ searchParams }: PageProps) {
  const resolvedParams = await searchParams
  const parsedQuery = customerQuerySchema.parse({
    ...resolvedParams,
    limit: resolvedParams.limit ? Number(resolvedParams.limit) : 100,
  })

  const [result, authContext] = await Promise.all([
    getCustomers(parsedQuery),
    getCurrentAuthUserContext(),
  ])

  return (
    <CustomerManager
      initialCustomers={result.customers}
      total={result.total}
      role={authContext?.profile?.role ?? 'user'}
      rights={authContext?.rights ?? []}
      initialQuery={parsedQuery.q ?? ''}
      initialStatus={parsedQuery.status}
    />
  )
}