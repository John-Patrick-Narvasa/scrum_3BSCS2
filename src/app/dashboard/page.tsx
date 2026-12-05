import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { createClient } from '@/lib/supabase/server'
import DashboardOverview from './DashboardOverview'

export default async function DashboardPage() {
  const ctx = await getCurrentAuthUserContext()
  const supabase = await createClient()

  const displayName = ctx?.profile?.firstname || ctx?.user?.email?.split('@')[0] || 'Member'
  const role = ctx?.profile?.role ?? 'user'
  const modules = ctx?.modules ?? []
  const rights = ctx?.rights ?? []
  const isSuperadmin = role === 'superadmin'
  const isAdmin = role === 'admin'

  const hasModule = (mod: string) =>
    isSuperadmin || (isAdmin && (modules.length === 0 || modules.includes(mod))) || modules.includes(mod)

  const canViewCust =
    hasModule('customer') || rights.some((r) => r.startsWith('CUST_'))
  const canViewProd =
    hasModule('product') || rights.some((r) => r.startsWith('PROD_') || r.startsWith('PRICE_'))
  const canViewHr =
    hasModule('hr') ||
    rights.some((r) => r.startsWith('EMP_') || r.startsWith('DEPT_') || r.startsWith('JOB_') || r.startsWith('JHIST_'))
  const canViewOrders =
    hasModule('sales') || rights.some((r) => r.startsWith('SALE_') || r.startsWith('SDTL_'))
  const canViewFinance =
    hasModule('sales') || rights.some((r) => r.startsWith('SALE_') || r.startsWith('PAY_'))

  let customersCount = 0
  let productsCount = 0
  let openOrdersCount = 0
  let totalRevenue = 0
  let employeesCount = 0
  let departmentsCount = 0
  let jobsCount = 0
  let monthlyData: Array<{ month: string; revenue: number; orders: number }> = []
  let yearlyData: Array<{ year: string; revenue: number; orders: number }> = []
  let rawSales: Array<{ salesdate: string; total_amount: number }> = []
  let productDistribution: Array<{ unit: string; count: number }> = []
  let topCustomers: Array<{ custno: string; custname: string; orders: number; total: number }> = []
  let topProducts: Array<{ prodcode: string; description: string; unit: string; qty: number; orders: number }> = []
  let deptDistribution: Array<{ code: string; name: string; count: number }> = []
  let jobDistribution: Array<{ code: string; name: string; count: number }> = []

  try {
    const [
      custRes,
      prodRes,
      openRes,
      salesRes,
      empRes,
      deptRes,
      jobRes,
      jhistRes,
      custSalesRes,
      balRes,
      sdtlRes,
    ] = await Promise.all([
      canViewCust
        ? supabase.from('customer').select('*', { count: 'exact', head: true }).eq('is_deleted', false)
        : Promise.resolve({ count: 0, data: null, error: null }),
      canViewProd
        ? supabase.from('product').select('prodcode, description, unit', { count: 'exact' }).eq('is_deleted', false)
        : Promise.resolve({ count: 0, data: null, error: null }),
      canViewOrders
        ? supabase.from('v_sale_balance').select('*', { count: 'exact', head: true }).gt('open_balance', 0)
        : Promise.resolve({ count: 0, data: null, error: null }),
      canViewFinance
        ? supabase.from('v_sale_total').select('salesdate, total_amount').eq('is_deleted', false)
        : Promise.resolve({ count: 0, data: [], error: null }),
      canViewHr
        ? supabase.from('employee').select('empno, sepdate', { count: 'exact' }).eq('is_deleted', false)
        : Promise.resolve({ count: 0, data: null, error: null }),
      canViewHr
        ? supabase.from('department').select('deptcode, deptname', { count: 'exact' }).eq('is_deleted', false)
        : Promise.resolve({ count: 0, data: null, error: null }),
      canViewHr
        ? supabase.from('job').select('jobcode, jobdesc', { count: 'exact' }).eq('is_deleted', false)
        : Promise.resolve({ count: 0, data: null, error: null }),
      canViewHr
        ? supabase
            .from('jobhistory')
            .select('empno, deptcode, jobcode, effdate')
            .eq('is_deleted', false)
            .order('effdate', { ascending: false })
        : Promise.resolve({ data: null, error: null }),
      canViewCust || canViewFinance
        ? supabase
            .from('sales')
            .select('transno, custno, customer:custno (custno, custname)')
            .eq('is_deleted', false)
        : Promise.resolve({ data: null, error: null }),
      canViewCust || canViewFinance
        ? supabase.from('v_sale_balance').select('transno, total_amount')
        : Promise.resolve({ data: null, error: null }),
      canViewProd || canViewFinance
        ? supabase
            .from('salesdetail')
            .select('prodcode, quantity, product:prodcode (prodcode, description, unit)')
            .eq('is_deleted', false)
        : Promise.resolve({ data: null, error: null }),
    ])

    customersCount = custRes?.count ?? 0
    productsCount = prodRes?.count ?? 0
    openOrdersCount = openRes?.count ?? 0
    const todayStr = new Date().toISOString().slice(0, 10)
    const activeEmpSet = new Set<string>()
    for (const e of (empRes?.data ?? []) as Array<{ empno: string; sepdate: string | null }>) {
      if (!e.sepdate || e.sepdate > todayStr) {
        activeEmpSet.add(e.empno)
      }
    }
    employeesCount = canViewHr ? activeEmpSet.size : 0
    departmentsCount = deptRes?.count ?? 0
    jobsCount = jobRes?.count ?? 0

    // Product Distribution (by unit)
    if (canViewProd && prodRes?.data) {
      const unitMap = new Map<string, number>()
      for (const p of prodRes.data as Array<{ unit?: string | null }>) {
        const u = (p.unit || 'other').toLowerCase()
        unitMap.set(u, (unitMap.get(u) ?? 0) + 1)
      }
      productDistribution = Array.from(unitMap.entries())
        .map(([unit, count]) => ({ unit, count }))
        .sort((a, b) => b.count - a.count)
    }

    // Top Customers
    if ((canViewCust || canViewFinance) && custSalesRes?.data) {
      const totalByTrans = new Map<string, number>()
      for (const b of (balRes?.data ?? []) as Array<{ transno: string | null; total_amount: number | null }>) {
        if (b.transno) totalByTrans.set(b.transno, Number(b.total_amount ?? 0))
      }
      const custAgg = new Map<string, { custno: string; custname: string; orders: number; total: number }>()
      for (const s of custSalesRes.data as any[]) {
        const cust = Array.isArray(s.customer) ? s.customer[0] : s.customer
        const existing = custAgg.get(s.custno) ?? {
          custno: s.custno,
          custname: cust?.custname ?? s.custno,
          orders: 0,
          total: 0,
        }
        existing.orders += 1
        existing.total += totalByTrans.get(s.transno) ?? 0
        custAgg.set(s.custno, existing)
      }
      topCustomers = Array.from(custAgg.values())
        .sort((a, b) => b.total - a.total || b.orders - a.orders)
        .slice(0, 5)
    }

    // Top Products Sales
    if ((canViewProd || canViewFinance) && sdtlRes?.data) {
      const prodAgg = new Map<
        string,
        { prodcode: string; description: string; unit: string; qty: number; orders: number }
      >()
      for (const line of sdtlRes.data as any[]) {
        const prod = Array.isArray(line.product) ? line.product[0] : line.product
        const existing = prodAgg.get(line.prodcode) ?? {
          prodcode: line.prodcode,
          description: prod?.description ?? line.prodcode,
          unit: prod?.unit ?? 'pc',
          qty: 0,
          orders: 0,
        }
        existing.qty += Number(line.quantity ?? 0)
        existing.orders += 1
        prodAgg.set(line.prodcode, existing)
      }
      topProducts = Array.from(prodAgg.values())
        .sort((a, b) => b.qty - a.qty)
        .slice(0, 5)
    }

    // HR Department & Job Distribution (based on latest active job history per active employee)
    if (canViewHr && jhistRes?.data) {
      const todayStr = new Date().toISOString().slice(0, 10)
      const deptNameMap = new Map<string, string>()
      for (const d of (deptRes?.data ?? []) as Array<{ deptcode: string; deptname: string | null }>) {
        deptNameMap.set(d.deptcode, d.deptname || d.deptcode)
      }
      const jobNameMap = new Map<string, string>()
      for (const j of (jobRes?.data ?? []) as Array<{ jobcode: string; jobdesc: string | null }>) {
        jobNameMap.set(j.jobcode, j.jobdesc || j.jobcode)
      }

      const latestByEmp = new Map<string, { deptcode: string; jobcode: string }>()
      for (const h of jhistRes.data as Array<{ empno: string; deptcode: string; jobcode: string; effdate: string }>) {
        if (h.effdate > todayStr) continue
        if (!activeEmpSet.has(h.empno)) continue
        if (!latestByEmp.has(h.empno)) {
          latestByEmp.set(h.empno, { deptcode: h.deptcode, jobcode: h.jobcode })
        }
      }

      const deptCounts = new Map<string, number>()
      const jobCounts = new Map<string, number>()
      for (const cur of latestByEmp.values()) {
        deptCounts.set(cur.deptcode, (deptCounts.get(cur.deptcode) ?? 0) + 1)
        jobCounts.set(cur.jobcode, (jobCounts.get(cur.jobcode) ?? 0) + 1)
      }

      deptDistribution = Array.from(deptCounts.entries())
        .map(([code, count]) => ({ code, name: deptNameMap.get(code) ?? code, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6)

      jobDistribution = Array.from(jobCounts.entries())
        .map(([code, count]) => ({ code, name: jobNameMap.get(code) ?? code, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6)
    }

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
      canViewHr={canViewHr}
      canViewOrders={canViewOrders}
      canViewFinance={canViewFinance}
      customersCount={customersCount}
      productsCount={productsCount}
      openOrdersCount={openOrdersCount}
      totalRevenue={totalRevenue}
      employeesCount={employeesCount}
      departmentsCount={departmentsCount}
      jobsCount={jobsCount}
      monthlyData={monthlyData}
      yearlyData={yearlyData}
      rawSales={rawSales}
      productDistribution={productDistribution}
      topCustomers={topCustomers}
      topProducts={topProducts}
      deptDistribution={deptDistribution}
      jobDistribution={jobDistribution}
    />
  )
}
