import {
  getPayments,
  getAllSaleBalances,
  getCustomerBalances,
} from '@/lib/services/payment.service'
import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { paymentQuerySchema } from '@/lib/validations/payment.schema'
import PaymentManager from './PaymentManager'

export const dynamic = 'force-dynamic'

interface PageProps {
  searchParams: Promise<{
    transNo?: string
    custNo?: string
    dateFrom?: string
    dateTo?: string
    status?: string
    page?: string
  }>
}

export default async function PaymentsPage({ searchParams }: PageProps) {
  const resolved = await searchParams
  const query = paymentQuerySchema.parse(resolved)

  const [paymentRes, saleBalances, customerBalances, authContext] = await Promise.all([
    getPayments(query),
    getAllSaleBalances(),
    getCustomerBalances(),
    getCurrentAuthUserContext(),
  ])

  return (
    <PaymentManager
      initialPayments={paymentRes.payments}
      total={paymentRes.total}
      saleBalances={saleBalances as any}
      customerBalances={customerBalances as any}
      role={authContext?.profile?.role ?? 'user'}
      rights={authContext?.rights ?? []}
      initialFilters={{
        transNo: query.transNo ?? '',
        custNo: query.custNo ?? '',
        dateFrom: query.dateFrom ?? '',
        dateTo: query.dateTo ?? '',
        status: query.status,
      }}
    />
  )
}