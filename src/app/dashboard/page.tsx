import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { createClient } from '@/lib/supabase/server'
import DashboardOverview from './DashboardOverview'

export default async function DashboardPage() {
  const ctx = await getCurrentAuthUserContext()
  const supabase = await createClient()

  const displayName = ctx?.profile?.firstname || ctx?.user?.email?.split('@')[0] || 'Member'
  const role = ctx?.profile?.role ?? 'user'
  const previewPreset = ctx?.previewPreset ?? 'ACTUAL'
  const rights = ctx?.rights ?? []
  const isAdmin = role === 'admin' || role === 'superadmin'

  const canViewCust = isAdmin || rights.includes('CUST_VIEW') || rights.includes('REP_TOPCUST')
  const canViewProd =
    isAdmin ||
    rights.includes('PROD_VIEW') ||
    rights.includes('PRICE_VIEW') ||
    rights.includes('REP_PRODMASTER') ||
    rights.includes('REP_TOPPROD')
  const canViewHr =
    isAdmin ||
    rights.some(
      (r) => r.startsWith('EMP_') || r.startsWith('DEPT_') || r.startsWith('JOB_') || r.startsWith('JHIST_')
    )
  const canViewOrders = isAdmin || rights.includes('SALE_VIEW') || rights.includes('REP_TOPSALES')
  const canViewFinance = isAdmin || rights.includes('SALE_VIEW') || rights.includes('PAY_VIEW')

  let customersCount = 0
  let productsCount = 0
  let openOrdersCount = 0
  let totalRevenue = 0
  let monthlyData: Array<{ month: string; revenue: number; orders: number }> = []
  let yearlyData: Array<{ year: string; revenue: number; orders: number }> = []
  let rawSales: Array<{ salesdate: string; total_amount: number }> = []

  // Enhanced analytics payloads
  let productDistribution: Array<{ label: string; count: number }> = []
  let topCustomers: Array<{
    custno: string
    custname: string
    payterm: string
    orderCount: number
    totalSales: number
    openBalance: number
  }> = []
  let topProductsSales: Array<{
    prodcode: string
    description: string
    unit: string
    totalQuantity: number
    totalRevenue: number
  }> = []
  let hrStats = {
    totalEmployees: 0,
    activeEmployed: 0,
    separatedEmployees: 0,
    departmentsCount: 0,
    jobsCount: 0,
    departmentBreakdown: [] as Array<{ code: string; name: string; count: number }>,
    jobBreakdown: [] as Array<{ code: string; name: string; count: number }>,
  }

  try {
    const [
      custRes,
      prodListRes,
      openRes,
      salesRes,
      custBalRes,
      saleLinesRes,
      empListRes,
      deptListRes,
      jobListRes,
      jhistListRes,
    ] = await Promise.all([
      canViewCust
        ? supabase.from('customer').select('custno, custname, payterm').eq('is_deleted', false)
        : Promise.resolve({ data: [], error: null }),
      canViewProd
        ? supabase.from('product').select('prodcode, description, unit').eq('is_deleted', false)
        : Promise.resolve({ data: [], error: null }),
      canViewOrders
        ? supabase.from('v_sale_balance').select('*', { count: 'exact', head: true }).gt('open_balance', 0)
        : Promise.resolve({ count: 0, data: null, error: null }),
      canViewFinance
        ? supabase.from('v_sale_total').select('transno, salesdate, total_amount').eq('is_deleted', false)
        : Promise.resolve({ data: [], error: null }),
      canViewCust || canViewFinance
        ? supabase.from('v_sale_balance').select('transno, custno, total_amount, open_balance')
        : Promise.resolve({ data: [], error: null }),
      canViewProd || canViewFinance
        ? supabase.from('v_saleline').select('transno, prodcode, quantity, amount')
        : Promise.resolve({ data: [], error: null }),
      canViewHr
        ? supabase.from('employee').select('empno, sepdate').eq('is_deleted', false)
        : Promise.resolve({ data: [], error: null }),
      canViewHr
        ? supabase.from('department').select('deptcode, deptname').eq('is_deleted', false)
        : Promise.resolve({ data: [], error: null }),
      canViewHr
        ? supabase.from('job').select('jobcode, jobdesc').eq('is_deleted', false)
        : Promise.resolve({ data: [], error: null }),
      canViewHr
        ? supabase.from('jobhistory').select('empno, deptcode, jobcode, effdate').eq('is_deleted', false).order('effdate', { ascending: false })
        : Promise.resolve({ data: [], error: null }),
    ])

    const custRows = custRes?.data ?? []
    const prodRows = prodListRes?.data ?? []
    customersCount = custRows.length
    productsCount = prodRows.length
    openOrdersCount = openRes?.count ?? 0

    // 1. Product distribution by unit (pie chart)
    if (canViewProd && prodRows.length > 0) {
      const unitMap = new Map<string, number>()
      for (const p of prodRows as any[]) {
        const u = (p.unit || 'Other').toUpperCase()
        unitMap.set(u, (unitMap.get(u) ?? 0) + 1)
      }
      productDistribution = Array.from(unitMap.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count)
    }

    // 2. Sales totals, monthly & yearly trends
    const salesTotals = salesRes?.data ?? []
    const activeTransNos = new Set<string>()
    if (canViewFinance && salesTotals.length > 0) {
      rawSales = salesTotals.map((s: any) => {
        if (s.transno) activeTransNos.add(s.transno)
        return {
          salesdate: String(s.salesdate),
          total_amount: Number(s.total_amount ?? 0),
        }
      })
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

    // 3. Top Customers by Revenue
    if ((canViewCust || canViewFinance) && (custBalRes?.data?.length ?? 0) > 0) {
      const custInfo = new Map<string, { custname: string; payterm: string }>()
      for (const c of custRows as any[]) {
        custInfo.set(c.custno, { custname: c.custname || c.custno, payterm: c.payterm || '-' })
      }
      const custAgg = new Map<
        string,
        { custno: string; custname: string; payterm: string; orderCount: number; totalSales: number; openBalance: number }
      >()
      for (const row of custBalRes.data as any[]) {
        if (!row.custno) continue
        const info = custInfo.get(row.custno)
        const existing = custAgg.get(row.custno) ?? {
          custno: row.custno,
          custname: info?.custname ?? row.custno,
          payterm: info?.payterm ?? '-',
          orderCount: 0,
          totalSales: 0,
          openBalance: 0,
        }
        existing.orderCount += 1
        existing.totalSales += Number(row.total_amount ?? 0)
        existing.openBalance += Number(row.open_balance ?? 0)
        custAgg.set(row.custno, existing)
      }
      topCustomers = Array.from(custAgg.values())
        .sort((a, b) => b.totalSales - a.totalSales)
        .slice(0, 5)
    }

    // 4. Top Product Sales
    if ((canViewProd || canViewFinance) && (saleLinesRes?.data?.length ?? 0) > 0) {
      const prodMap = new Map<string, { description: string; unit: string }>()
      for (const p of prodRows as any[]) {
        prodMap.set(p.prodcode, { description: p.description || p.prodcode, unit: p.unit || '-' })
      }
      const prodSalesAgg = new Map<
        string,
        { prodcode: string; description: string; unit: string; totalQuantity: number; totalRevenue: number }
      >()
      for (const line of saleLinesRes.data as any[]) {
        if (!line.prodcode) continue
        if (activeTransNos.size > 0 && line.transno && !activeTransNos.has(line.transno)) continue
        const info = prodMap.get(line.prodcode)
        const existing = prodSalesAgg.get(line.prodcode) ?? {
          prodcode: line.prodcode,
          description: info?.description ?? line.prodcode,
          unit: info?.unit ?? '-',
          totalQuantity: 0,
          totalRevenue: 0,
        }
        existing.totalQuantity += Number(line.quantity ?? 0)
        existing.totalRevenue += Number(line.amount ?? 0)
        prodSalesAgg.set(line.prodcode, existing)
      }
      topProductsSales = Array.from(prodSalesAgg.values())
        .sort((a, b) => b.totalRevenue - a.totalRevenue)
        .slice(0, 5)
    }

    // 5. HR Analytics (Employees, Departments, Jobs)
    if (canViewHr) {
      const emps = (empListRes?.data ?? []) as any[]
      const depts = (deptListRes?.data ?? []) as any[]
      const jobs = (jobListRes?.data ?? []) as any[]
      const jhists = (jhistListRes?.data ?? []) as any[]
      const todayStr = new Date().toISOString().split('T')[0]

      const activeEmpNos = new Set<string>()
      let activeEmployed = 0
      let separatedEmployees = 0
      for (const e of emps) {
        const isSep = Boolean(e.sepdate && e.sepdate <= todayStr)
        if (isSep) {
          separatedEmployees += 1
        } else {
          activeEmployed += 1
          activeEmpNos.add(e.empno)
        }
      }

      // Current role per active employee (latest effdate <= today)
      const currentJobByEmp = new Map<string, { deptcode: string; jobcode: string }>()
      for (const jh of jhists) {
        if (!activeEmpNos.has(jh.empno)) continue
        if (jh.effdate && jh.effdate > todayStr) continue
        if (!currentJobByEmp.has(jh.empno)) {
          currentJobByEmp.set(jh.empno, { deptcode: jh.deptcode, jobcode: jh.jobcode })
        }
      }

      const deptNames = new Map<string, string>(depts.map((d) => [d.deptcode, d.deptname || d.deptcode]))
      const jobNames = new Map<string, string>(jobs.map((j) => [j.jobcode, j.jobdesc || j.jobcode]))

      const deptCounts = new Map<string, number>()
      const jobCounts = new Map<string, number>()
      for (const { deptcode, jobcode } of currentJobByEmp.values()) {
        if (deptcode) deptCounts.set(deptcode, (deptCounts.get(deptcode) ?? 0) + 1)
        if (jobcode) jobCounts.set(jobcode, (jobCounts.get(jobcode) ?? 0) + 1)
      }

      hrStats = {
        totalEmployees: emps.length,
        activeEmployed,
        separatedEmployees,
        departmentsCount: depts.length,
        jobsCount: jobs.length,
        departmentBreakdown: Array.from(deptCounts.entries())
          .map(([code, count]) => ({ code, name: deptNames.get(code) ?? code, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 6),
        jobBreakdown: Array.from(jobCounts.entries())
          .map(([code, count]) => ({ code, name: jobNames.get(code) ?? code, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 6),
      }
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
      previewPreset={previewPreset}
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
      monthlyData={monthlyData}
      yearlyData={yearlyData}
      rawSales={rawSales}
      productDistribution={productDistribution}
      topCustomers={topCustomers}
      topProductsSales={topProductsSales}
      hrStats={hrStats}
    />
  )
}
