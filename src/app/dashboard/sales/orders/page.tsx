import { getSales, getSalesLookups } from '@/lib/services/sales.service'
import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { salesQuerySchema } from '@/lib/validations/sales.schema'
import OrdersManager from './OrdersManager'

export const dynamic = 'force-dynamic'

interface PageProps {
  searchParams: Promise<{
    q?: string
    custNo?: string
    dateFrom?: string
    dateTo?: string
    status?: string
    page?: string
    limit?: string
  }>
}

export default async function SalesOrdersPage({ searchParams }: PageProps) {
  const resolved = await searchParams
  const query = salesQuerySchema.parse({
    ...resolved,
    limit: resolved.limit ? Number(resolved.limit) : 100,
  })

  const [salesRes, lookups, authContext] = await Promise.all([
    getSales(query),
    getSalesLookups(),
    getCurrentAuthUserContext(),
  ])

  return (
    <OrdersManager
      initialSales={salesRes.sales}
      total={salesRes.total}
      lookups={lookups}
      role={authContext?.profile?.role ?? 'user'}
      rights={authContext?.rights ?? []}
      initialFilters={{
        q: query.q ?? '',
        custNo: query.custNo ?? '',
        dateFrom: query.dateFrom ?? '',
        dateTo: query.dateTo ?? '',
        status: query.status,
      }}
    />
  )
}