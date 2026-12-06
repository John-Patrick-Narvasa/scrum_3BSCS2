import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { createClient } from '@/lib/supabase/server'
import DashboardOverview from './DashboardOverview'

export default async function DashboardPage() {
  const ctx = await getCurrentAuthUserContext()
  const supabase = await createClient()

  const displayName = ctx?.profile?.firstname || ctx?.user?.email?.split('@')[0] || 'Member'
  const role = ctx?.profile?.role ?? 'user'
  const rights = ctx?.rights ?? []
  const isAdmin = role === 'admin' || role === 'superadmin'

  const canViewCust = isAdmin || rights.includes('CUST_VIEW')
  const canViewProd = isAdmin || rights.includes('PROD_VIEW')
  const canViewOrders = isAdmin || rights.includes('SALE_VIEW')
  const canViewFinance = isAdmin || rights.includes('SALE_VIEW') || rights.includes('PAY_VIEW')

  let customersCount = 0
  let productsCount = 0
  let openOrdersCount = 0
  let totalRevenue = 0
  let monthlyData: Array<{ month: string; revenue: number; orders: number }> = []
  let yearlyData: Array<{ year: string; revenue: number; orders: number }> = []
  let rawSales: Array<{ salesdate: string; total_amount: number }> = []

  try {
    const [custRes, prodRes, openRes, salesRes] = await Promise.all([
      canViewCust
        ? supabase.from('customer').select('*', { count: 'exact', head: true }).eq('is_deleted', false)
        : Promise.resolve({ count: 0, data: null, error: null }),
      canViewProd
        ? supabase.from('product').select('*', { count: 'exact', head: true }).eq('is_deleted', false)
        : Promise.resolve({ count: 0, data: null, error: null }),
      canViewOrders
        ? supabase.from('v_sale_balance').select('*', { count: 'exact', head: true }).gt('open_balance', 0)
        : Promise.resolve({ count: 0, data: null, error: null }),
      canViewFinance
        ? supabase.from('v_sale_total').select('salesdate, total_amount').eq('is_deleted', false)
        : Promise.resolve({ count: 0, data: [], error: null }),
    ])

    customersCount = custRes?.count ?? 0
    productsCount = prodRes?.count ?? 0
    openOrdersCount = openRes?.count ?? 0

    const salesTotals = salesRes?.data
    if (canViewFinance && salesTotals && salesTotals.length > 0) {
      rawSales = salesTotals.map((s: any) => ({
        salesdate: String(s.salesdate),
        total_amount: Number(s.total_amount ?? 0),
      }))
      totalRevenue = rawSales.reduce((acc, row) => acc + row.total_amount, 0)

      const monthMap: Record<string, { revenue: number; orders: number }> = {}
      const yearMap: Record<string, { revenue: number; orders: number }> = {}

      salesTotals.forEach((sale: any) => {
        const date = new Date(sale.salesdate)
        if (!isNaN(date.getTime())) {
          const mName = date.toLocaleString('default', { month: 'short' })
          const yName = String(date.getFullYear())
          const amount = Number(sale.total_amount ?? 0)

          monthMap[mName] = monthMap[mName] || { revenue: 0, orders: 0 }
          monthMap[mName].revenue += amount
          monthMap[mName].orders += 1

          yearMap[yName] = yearMap[yName] || { revenue: 0, orders: 0 }
          yearMap[yName].revenue += amount
          yearMap[yName].orders += 1
        }
      })

      const monthOrder = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      monthlyData = monthOrder
        .filter((m) => monthMap[m] !== undefined)
        .map((m) => ({
          month: m,
          revenue: monthMap[m].revenue,
          orders: monthMap[m].orders,
        }))

      yearlyData = Object.keys(yearMap)
        .sort()
        .map((y) => ({
          year: y,
          revenue: yearMap[y].revenue,
          orders: yearMap[y].orders,
        }))
    }
  } catch {
    // If database queries fail, reflect clean zero states rather than misleading mock data
    customersCount = 0
    productsCount = 0
    openOrdersCount = 0
    totalRevenue = 0
    monthlyData = []
    yearlyData = []
    rawSales = []
  }

  return (
    <DashboardOverview
      displayName={displayName}
      role={role}
      rights={rights}
      canViewCust={canViewCust}
      canViewProd={canViewProd}
      canViewOrders={canViewOrders}
      canViewFinance={canViewFinance}
      customersCount={customersCount}
      productsCount={productsCount}
      openOrdersCount={openOrdersCount}
      totalRevenue={totalRevenue}
      monthlyData={monthlyData}
      yearlyData={yearlyData}
      rawSales={rawSales}
    />
  )
}
