import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { createClient } from '@/lib/supabase/server'
import DashboardOverview from './DashboardOverview'

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export default async function DashboardPage() {
  const ctx = await getCurrentAuthUserContext()
  const supabase = await createClient()

  const displayName = ctx?.profile?.firstname || ctx?.user?.email?.split('@')[0] || 'Member'
  const role = ctx?.profile?.role ?? 'user'
  const accountStatus = ctx?.profile?.status ?? 'active'
  const rights = ctx?.rights ?? []
  const previewPreset = ctx?.previewPreset ?? 'ACTUAL'
  const isAdmin = role === 'admin' || role === 'superadmin'

  const canViewCust =
    accountStatus === 'active' &&
    (isAdmin || rights.some((r) => r.startsWith('CUST_') || r === 'REP_TOPCUST'))
  const canViewProd =
    accountStatus === 'active' &&
    (isAdmin || rights.some((r) => r.startsWith('PROD_') || r.startsWith('PRICE_') || r === 'REP_PRODMASTER' || r === 'REP_TOPPROD'))
  const canViewHr =
    accountStatus === 'active' &&
    (isAdmin ||
      rights.some(
        (r) =>
          r.startsWith('EMP_') ||
          r.startsWith('DEPT_') ||
          r.startsWith('JOB_') ||
          r.startsWith('JHIST_') ||
          r === 'REP_ACTEMP' ||
          r === 'REP_ALLEMP' ||
          r === 'REP_JOBHIST'
      ))
  const canViewOrders =
    accountStatus === 'active' &&
    (isAdmin || rights.some((r) => r.startsWith('SALE_') || r.startsWith('SDTL_') || r === 'REP_TOPSALES'))
  const canViewFinance =
    accountStatus === 'active' &&
    (isAdmin ||
      rights.some((r) => r.startsWith('SALE_') || r.startsWith('PAY_') || r === 'REP_TOPSALES'))
  const canViewTopCustomers =
    accountStatus === 'active' &&
    (isAdmin || rights.includes('REP_TOPCUST') || (rights.includes('CUST_VIEW') && rights.includes('SALE_VIEW')))
  const canViewTopProducts =
    accountStatus === 'active' &&
    (isAdmin || rights.includes('REP_TOPPROD') || (rights.includes('PROD_VIEW') && rights.includes('SDTL_VIEW')) || rights.includes('SALE_VIEW'))

  let customersCount = 0
  let productsCount = 0
  let openOrdersCount = 0
  let totalRevenue = 0
  let activeEmployeesCount = 0
  let separatedEmployeesCount = 0
  let departmentsCount = 0
  let jobsCount = 0

  let monthlyData: Array<{ month: string; revenue: number; orders: number }> = []
  let yearlyData: Array<{ year: string; revenue: number; orders: number }> = []
  let rawSales: Array<{ salesdate: string; total_amount: number }> = []

  let productUnitDist: Array<{ label: string; value: number }> = []
  let productCategoryDist: Array<{ label: string; value: number }> = []
  let customerTermsDist: Array<{ label: string; value: number }> = []
  let topCustomers: Array<{
    custno: string
    custname: string
    payterm: string
    total_sales: number
    total_paid: number
    total_balance: number
  }> = []
  let topProducts: Array<{
    prodcode: string
    description: string
    unit: string
    totalQty: number
    totalRevenue: number
  }> = []
  let departmentStats: Array<{ deptcode: string; deptname: string; headcount: number }> = []
  let jobStats: Array<{ jobcode: string; jobdesc: string; headcount: number }> = []
  let employeeGenderStats: { male: number; female: number } = { male: 0, female: 0 }
  let recentEmployees: Array<{
    empno: string
    name: string
    gender: string
    hiredate: string
    sepdate: string | null
    currentJob: string | null
    currentDept: string | null
  }> = []

  try {
    const [
      custRes,
      custBalRes,
      prodRes,
      openRes,
      salesRes,
      salelineRes,
      empRes,
      deptRes,
      jobRes,
      jhistRes,
    ] = await Promise.all([
      canViewCust
        ? supabase
            .from('customer')
            .select('custno, payterm', { count: 'exact' })
            .eq('is_deleted', false)
            .limit(2000)
        : Promise.resolve({ count: 0, data: null, error: null }),
      canViewTopCustomers
        ? supabase
            .from('v_customer_balance')
            .select('custno, custname, payterm, total_sales, total_paid, total_balance')
            .eq('is_deleted', false)
            .order('total_sales', { ascending: false })
            .limit(10)
        : Promise.resolve({ data: null, error: null }),
      canViewProd
        ? supabase
            .from('product')
            .select('prodcode, description, unit', { count: 'exact' })
            .eq('is_deleted', false)
            .limit(2000)
        : Promise.resolve({ count: 0, data: null, error: null }),
      canViewOrders
        ? supabase
            .from('v_sale_balance')
            .select('*', { count: 'exact', head: true })
            .eq('is_deleted', false)
            .gt('open_balance', 0)
        : Promise.resolve({ count: 0, data: null, error: null }),
      canViewFinance
        ? supabase
            .from('v_sale_total')
            .select('transno, salesdate, total_amount')
            .eq('is_deleted', false)
            .limit(5000)
        : Promise.resolve({ data: null, error: null }),
      canViewTopProducts
        ? supabase
            .from('v_saleline')
            .select('transno, prodcode, description, unit, quantity, amount, is_deleted')
            .eq('is_deleted', false)
            .limit(10000)
        : Promise.resolve({ data: null, error: null }),
      canViewHr
        ? supabase
            .from('employee')
            .select('empno, firstname, lastname, gender, hiredate, sepdate', { count: 'exact' })
            .eq('is_deleted', false)
            .order('hiredate', { ascending: false })
            .limit(2000)
        : Promise.resolve({ count: 0, data: null, error: null }),
      canViewHr
        ? supabase.from('department').select('deptcode, deptname').eq('is_deleted', false).order('deptcode')
        : Promise.resolve({ data: null, error: null }),
      canViewHr
        ? supabase.from('job').select('jobcode, jobdesc').eq('is_deleted', false).order('jobcode')
        : Promise.resolve({ data: null, error: null }),
      canViewHr
        ? supabase
            .from('jobhistory')
            .select('empno, jobcode, deptcode, effdate')
            .eq('is_deleted', false)
            .order('effdate', { ascending: false })
            .limit(5000)
        : Promise.resolve({ data: null, error: null }),
    ])

    // 1. Customers & Top Customers
    customersCount = custRes?.count ?? (custRes?.data?.length ?? 0)
    if (custRes?.data) {
      const termCounts = new Map<string, number>()
      for (const c of custRes.data as any[]) {
        const term = String(c.payterm || 'COD')
        termCounts.set(term, (termCounts.get(term) ?? 0) + 1)
      }
      customerTermsDist = Array.from(termCounts.entries()).map(([label, value]) => ({ label, value }))
    }

    if (custBalRes?.data) {
      topCustomers = (custBalRes.data as any[]).map((c) => ({
        custno: c.custno,
        custname: c.custname ?? 'Unknown',
        payterm: c.payterm ?? 'COD',
        total_sales: Number(c.total_sales ?? 0),
        total_paid: Number(c.total_paid ?? 0),
        total_balance: Number(c.total_balance ?? 0),
      }))
    }

    // 2. Products & Product Distribution (Unit + Category)
    productsCount = prodRes?.count ?? (prodRes?.data?.length ?? 0)
    if (prodRes?.data) {
      const unitMap = new Map<string, number>()
      const catMap = new Map<string, number>()
      for (const p of prodRes.data as any[]) {
        const unit = String(p.unit || 'ea').toUpperCase()
        unitMap.set(unit, (unitMap.get(unit) ?? 0) + 1)

        const prefixMatch = String(p.prodcode || '').match(/^[A-Za-z]+/)
        const cat = prefixMatch ? prefixMatch[0].toUpperCase() : 'OTHER'
        catMap.set(cat, (catMap.get(cat) ?? 0) + 1)
      }
      productUnitDist = Array.from(unitMap.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([label, value]) => ({ label, value }))

      const sortedCats = Array.from(catMap.entries()).sort((a, b) => b[1] - a[1])
      if (sortedCats.length > 6) {
        const top5 = sortedCats.slice(0, 5)
        const otherSum = sortedCats.slice(5).reduce((acc, [, v]) => acc + v, 0)
        productCategoryDist = [
          ...top5.map(([label, value]) => ({ label: `Family ${label}`, value })),
          { label: 'Other Lines', value: otherSum },
        ]
      } else {
        productCategoryDist = sortedCats.map(([label, value]) => ({ label: `Family ${label}`, value }))
      }
    }

    // 3. Sales, Revenue & Top Products Sales
    openOrdersCount = openRes?.count ?? 0
    const activeTransSet = new Set<string>()

    if (canViewFinance && salesRes?.data && salesRes.data.length > 0) {
      rawSales = (salesRes.data as any[]).map((s) => {
        if (s.transno) activeTransSet.add(s.transno)
        return {
          salesdate: String(s.salesdate),
          total_amount: Number(s.total_amount ?? 0),
        }
      })
      totalRevenue = rawSales.reduce((acc, row) => acc + row.total_amount, 0)

      const monthMap: Record<string, { revenue: number; orders: number }> = {}
      const yearMap: Record<string, { revenue: number; orders: number }> = {}

      for (const sale of rawSales) {
        const parts = sale.salesdate.split('-')
        if (parts.length >= 2) {
          const yName = parts[0]
          const mIdx = Number(parts[1]) - 1
          const mName = MONTH_SHORT[mIdx]
          if (yName && mName) {
            monthMap[mName] = monthMap[mName] || { revenue: 0, orders: 0 }
            monthMap[mName].revenue += sale.total_amount
            monthMap[mName].orders += 1

            yearMap[yName] = yearMap[yName] || { revenue: 0, orders: 0 }
            yearMap[yName].revenue += sale.total_amount
            yearMap[yName].orders += 1
          }
        }
      }

      monthlyData = MONTH_SHORT.filter((m) => monthMap[m] !== undefined).map((m) => ({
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

    if (salelineRes?.data) {
      const prodAgg = new Map<
        string,
        { prodcode: string; description: string; unit: string; totalQty: number; totalRevenue: number }
      >()

      for (const line of salelineRes.data as any[]) {
        if (!line.prodcode) continue
        if (activeTransSet.size > 0 && line.transno && !activeTransSet.has(line.transno)) continue
        const existing = prodAgg.get(line.prodcode) ?? {
          prodcode: line.prodcode,
          description: line.description ?? line.prodcode,
          unit: line.unit ?? 'ea',
          totalQty: 0,
          totalRevenue: 0,
        }
        existing.totalQty += Number(line.quantity ?? 0)
        existing.totalRevenue += Number(line.amount ?? 0)
        prodAgg.set(line.prodcode, existing)
      }

      topProducts = Array.from(prodAgg.values())
        .sort((a, b) => b.totalRevenue - a.totalRevenue || b.totalQty - a.totalQty)
        .slice(0, 8)
    }

    // 4. HR Analytics (Employees, Departments, Jobs)
    if (canViewHr && empRes?.data) {
      const today = new Date().toISOString().split('T')[0]
      const employeesList = empRes.data as any[]
      activeEmployeesCount = employeesList.filter((e) => !e.sepdate).length
      separatedEmployeesCount = employeesList.filter((e) => Boolean(e.sepdate)).length
      employeeGenderStats = {
        male: employeesList.filter((e) => e.gender === 'M' && !e.sepdate).length,
        female: employeesList.filter((e) => e.gender === 'F' && !e.sepdate).length,
      }

      const depts = (deptRes?.data ?? []) as any[]
      const jobs = (jobRes?.data ?? []) as any[]
      departmentsCount = depts.length
      jobsCount = jobs.length

      const deptNameMap = new Map<string, string>(depts.map((d) => [d.deptcode, d.deptname || d.deptcode]))
      const jobDescMap = new Map<string, string>(jobs.map((j) => [j.jobcode, j.jobdesc || j.jobcode]))

      // Current job per active employee (latest effdate <= today)
      const latestJobByEmp = new Map<string, { jobcode: string; deptcode: string; effdate: string }>()
      for (const h of (jhistRes?.data ?? []) as any[]) {
        if (h.effdate <= today && !latestJobByEmp.has(h.empno)) {
          latestJobByEmp.set(h.empno, {
            jobcode: h.jobcode,
            deptcode: h.deptcode,
            effdate: h.effdate,
          })
        }
      }

      const deptHeadcount = new Map<string, number>()
      const jobHeadcount = new Map<string, number>()
      const activeEmpSet = new Set(employeesList.filter((e) => !e.sepdate).map((e) => e.empno))

      for (const empno of activeEmpSet) {
        const curr = latestJobByEmp.get(empno)
        if (curr) {
          deptHeadcount.set(curr.deptcode, (deptHeadcount.get(curr.deptcode) ?? 0) + 1)
          jobHeadcount.set(curr.jobcode, (jobHeadcount.get(curr.jobcode) ?? 0) + 1)
        }
      }

      departmentStats = depts.map((d) => ({
        deptcode: d.deptcode,
        deptname: d.deptname || d.deptcode,
        headcount: deptHeadcount.get(d.deptcode) ?? 0,
      })).sort((a, b) => b.headcount - a.headcount)

      jobStats = jobs.map((j) => ({
        jobcode: j.jobcode,
        jobdesc: j.jobdesc || j.jobcode,
        headcount: jobHeadcount.get(j.jobcode) ?? 0,
      })).sort((a, b) => b.headcount - a.headcount)

      recentEmployees = employeesList.slice(0, 8).map((e) => {
        const curr = latestJobByEmp.get(e.empno)
        return {
          empno: e.empno,
          name: `${e.lastname ?? ''}, ${e.firstname ?? ''}`.trim(),
          gender: e.gender ?? '-',
          hiredate: e.hiredate ?? '-',
          sepdate: e.sepdate ?? null,
          currentJob: curr ? jobDescMap.get(curr.jobcode) || curr.jobcode : null,
          currentDept: curr ? deptNameMap.get(curr.deptcode) || curr.deptcode : null,
        }
      })
    }
  } catch {
    // Graceful clean zero fallback if database queries encounter RLS or transient error
  }

  return (
    <DashboardOverview
      displayName={displayName}
      role={role}
      accountStatus={accountStatus}
      previewPreset={previewPreset}
      rights={rights}
      canViewCust={canViewCust}
      canViewProd={canViewProd}
      canViewHr={canViewHr}
      canViewOrders={canViewOrders}
      canViewFinance={canViewFinance}
      canViewTopCustomers={canViewTopCustomers}
      canViewTopProducts={canViewTopProducts}
      customersCount={customersCount}
      productsCount={productsCount}
      openOrdersCount={openOrdersCount}
      totalRevenue={totalRevenue}
      activeEmployeesCount={activeEmployeesCount}
      separatedEmployeesCount={separatedEmployeesCount}
      departmentsCount={departmentsCount}
      jobsCount={jobsCount}
      monthlyData={monthlyData}
      yearlyData={yearlyData}
      rawSales={rawSales}
      productUnitDist={productUnitDist}
      productCategoryDist={productCategoryDist}
      customerTermsDist={customerTermsDist}
      topCustomers={topCustomers}
      topProducts={topProducts}
      departmentStats={departmentStats}
      jobStats={jobStats}
      employeeGenderStats={employeeGenderStats}
      recentEmployees={recentEmployees}
    />
  )
}
