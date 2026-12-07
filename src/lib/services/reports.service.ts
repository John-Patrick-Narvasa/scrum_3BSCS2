// reports.service.ts (Read-Only Service)
import { createClient } from '@/lib/supabase/server'
import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import {
  DateRangeTopNFilterInput,
  EmployeeHistoryReportQueryInput,
} from '@/lib/validations/reports.schema'

async function assertReportRights(requiredRights: string[]) {
  const ctx = await getCurrentAuthUserContext()
  if (!ctx?.user) {
    throw new Error('Authentication required to run reports.')
  }
  if (ctx.profile?.status === 'blocked') {
    throw new Error('Your account is blocked. Access denied.')
  }
  if (ctx.profile?.status === 'pending') {
    throw new Error('Your account is in a pending approval state. An administrator must activate your account.')
  }

  const role = ctx.profile?.role
  if (role === 'admin' || role === 'superadmin') {
    return
  }

  const missing = requiredRights.filter((r) => !ctx.rights.includes(r))
  if (missing.length > 0) {
    throw new Error(`Access denied. Missing required permission(s): ${missing.join(', ')}`)
  }
}

// getTopCustomersReport() - require REP_TOPCUST right; execute top N customers query by sales volume
export async function getTopCustomersReport(rawFilter?: Partial<DateRangeTopNFilterInput>) {
  await assertReportRights(['REP_TOPCUST'])
  const supabase = await createClient()

  const topN = rawFilter?.topN ?? 10
  const dateFrom = rawFilter?.dateFrom
  const dateTo = rawFilter?.dateTo

  let salesQuery = supabase
    .from('sales')
    .select(
      `
      transno,
      salesdate,
      custno,
      customer:custno (custno, custname, payterm)
    `
    )
    .eq('is_deleted', false)

  if (dateFrom) salesQuery = salesQuery.gte('salesdate', dateFrom)
  if (dateTo) salesQuery = salesQuery.lte('salesdate', dateTo)

  const { data: salesRows, error: salesErr } = await salesQuery
  if (salesErr) throw new Error(salesErr.message)

  const salesList = salesRows ?? []
  if (salesList.length === 0) return []

  const transNos = salesList.map((s) => s.transno)
  const { data: balances, error: balErr } = await supabase
    .from('v_sale_balance')
    .select('transno, total_amount, paid_amount, open_balance') // <-- FIXED
    .in('transno', transNos)

  if (balErr) throw new Error(balErr.message)

  const totalByTrans = new Map<string, { sale_total: number; paid_total: number; balance: number }>()
  for (const b of balances ?? []) {
    if (!b.transno) continue
    totalByTrans.set(b.transno, {
      sale_total: Number(b.total_amount ?? 0),
      paid_total: Number(b.paid_amount ?? 0),
      balance: Number(b.open_balance ?? 0),
    })
  }

  const customerAgg = new Map<
    string,
    {
      custno: string
      custname: string
      payterms: string
      orderCount: number
      totalSalesVolume: number
      totalPaid: number
      openBalance: number
    }
  >()

  for (const s of salesList) {
    const cust = Array.isArray(s.customer) ? s.customer[0] : s.customer
    const financials = totalByTrans.get(s.transno) ?? {
      sale_total: 0,
      paid_total: 0,
      balance: 0,
    }

    const existing = customerAgg.get(s.custno) ?? {
      custno: s.custno,
      custname: cust?.custname ?? 'Unknown',
      payterms: cust?.payterm ?? '-',
      orderCount: 0,
      totalSalesVolume: 0,
      totalPaid: 0,
      openBalance: 0,
    }

    existing.orderCount += 1
    existing.totalSalesVolume += financials.sale_total
    existing.totalPaid += financials.paid_total
    existing.openBalance += financials.balance
    customerAgg.set(s.custno, existing)
  }

  return Array.from(customerAgg.values())
    .sort((a, b) => b.totalSalesVolume - a.totalSalesVolume)
    .slice(0, topN)
}

// getProductMasterListReport() - require REP_PRODMASTER right; list active products with current pricing
export async function getProductMasterListReport() {
  await assertReportRights(['REP_PRODMASTER'])
  const supabase = await createClient()
  const today = new Date().toISOString().split('T')[0]

  const { data: products, error: prodErr } = await supabase
    .from('product')
    .select('prodcode, description, unit')
    .eq('is_deleted', false)
    .order('prodcode', { ascending: true })

  if (prodErr) throw new Error(prodErr.message)

  const list = products ?? []
  if (list.length === 0) return []

  const { data: prices, error: priceErr } = await supabase
    .from('pricehist')
    .select('prodcode, effdate, unitprice')
    .in(
      'prodcode',
      list.map((p) => p.prodcode)
    )
    .eq('is_deleted', false)
    .lte('effdate', today)
    .order('effdate', { ascending: false })

  if (priceErr) throw new Error(priceErr.message)

  const currentPriceMap = new Map<string, { unitprice: number; effdate: string }>()
  for (const row of prices ?? []) {
    if (!currentPriceMap.has(row.prodcode)) {
      currentPriceMap.set(row.prodcode, {
        unitprice: Number(row.unitprice),
        effdate: row.effdate,
      })
    }
  }

  return list.map((p) => {
    const activePrice = currentPriceMap.get(p.prodcode)
    return {
      prodcode: p.prodcode,
      description: p.description ?? '',
      unit: p.unit ?? '',
      currentPrice: activePrice?.unitprice ?? null,
      effectiveDate: activePrice?.effdate ?? null,
    }
  })
}

// getTopProductsReport() - require REP_TOPPROD right; calculate top selling products by quantity & amount
export async function getTopProductsReport(rawFilter?: Partial<DateRangeTopNFilterInput>) {
  await assertReportRights(['REP_TOPPROD'])
  const supabase = await createClient()

  const topN = rawFilter?.topN ?? 10
  const dateFrom = rawFilter?.dateFrom
  const dateTo = rawFilter?.dateTo

  let salesQuery = supabase
    .from('sales')
    .select('transno, salesdate')
    .eq('is_deleted', false)

  if (dateFrom) salesQuery = salesQuery.gte('salesdate', dateFrom)
  if (dateTo) salesQuery = salesQuery.lte('salesdate', dateTo)

  const { data: salesRows, error: salesErr } = await salesQuery
  if (salesErr) throw new Error(salesErr.message)

  const transNos = (salesRows ?? []).map((s) => s.transno)
  if (transNos.length === 0) return []

  const [{ data: lineRows, error: lineErr }, { data: products, error: prodErr }] =
    await Promise.all([
      supabase
        .from('v_saleline')
        .select('transno, prodcode, quantity, unitprice, amount') // <-- FIXED from line_total
        .in('transno', transNos),
      supabase.from('product').select('prodcode, description, unit'),
    ])

  if (lineErr) throw new Error(lineErr.message)
  if (prodErr) throw new Error(prodErr.message)

  const prodInfoMap = new Map<string, { description: string; unit: string }>()
  for (const p of products ?? []) {
    prodInfoMap.set(p.prodcode, {
      description: p.description ?? '',
      unit: p.unit ?? '',
    })
  }

  const prodAgg = new Map<
    string,
    {
      prodcode: string
      description: string
      unit: string
      totalQuantity: number
      totalRevenue: number
      transactionCount: number
    }
  >()

  for (const line of lineRows ?? []) {
      if (!line.prodcode) continue
      const info = prodInfoMap.get(line.prodcode)
      const existing = prodAgg.get(line.prodcode) ?? {
        prodcode: line.prodcode,
        description: info?.description ?? 'Unknown',
        unit: info?.unit ?? '-',
        totalQuantity: 0,
        totalRevenue: 0,
        transactionCount: 0,
      }

      existing.totalQuantity += Number(line.quantity ?? 0)
      existing.totalRevenue += Number(line.amount ?? 0)
      existing.transactionCount += 1
      prodAgg.set(line.prodcode, existing)
    }

  return Array.from(prodAgg.values())
    .sort((a, b) => b.totalRevenue - a.totalRevenue || b.totalQuantity - a.totalQuantity)
    .slice(0, topN)
}

// getActiveEmployeesReport() - require REP_ACTEMP right; list current active employees (sepDate is null)
export async function getActiveEmployeesReport() {
  await assertReportRights(['REP_ACTEMP'])
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('employee')
    .select('empno, lastname, firstname, gender, hiredate, sepdate')
    .eq('is_deleted', false)
    .is('sepdate', null)
    .order('lastname', { ascending: true })
    .order('firstname', { ascending: true })

  if (error) throw new Error(error.message)
  return data ?? []
}

// getAllEmployeesReport() - require REP_ALLEMP right; list all active & separated employees
export async function getAllEmployeesReport() {
  await assertReportRights(['REP_ALLEMP'])
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('employee')
    .select('empno, lastname, firstname, gender, hiredate, sepdate')
    .eq('is_deleted', false)
    .order('empno', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []).map((emp) => ({
    ...emp,
    employmentStatus: emp.sepdate ? 'Separated' : 'Active',
  }))
}

// getEmployeeJobHistoryReport() - require REP_JOBHIST & JHIST_VIEW rights; detailed career and salary history
export async function getEmployeeJobHistoryReport(input: EmployeeHistoryReportQueryInput) {
  await assertReportRights(['REP_JOBHIST', 'JHIST_VIEW'])
  const supabase = await createClient()

  const [empRes, histRes] = await Promise.all([
    supabase
      .from('employee')
      .select('empno, lastname, firstname, gender, birthdate, hiredate, sepdate')
      .eq('empno', input.empNo)
      .eq('is_deleted', false)
      .single(),
    supabase
      .from('jobhistory')
      .select(
        `
        empno,
        jobcode,
        deptcode,
        effdate,
        salary,
        job:jobcode (jobcode, jobdesc),
        department:deptcode (deptcode, deptname)
      `
      )
      .eq('empno', input.empNo)
      .eq('is_deleted', false)
      .order('effdate', { ascending: false }),
  ])

  if (empRes.error) throw new Error(empRes.error.message)
  if (histRes.error) throw new Error(histRes.error.message)

  return {
    employee: empRes.data,
    history: (histRes.data ?? []).map((h) => {
      const job = Array.isArray(h.job) ? h.job[0] : h.job
      const dept = Array.isArray(h.department) ? h.department[0] : h.department
      return {
        empno: h.empno,
        jobcode: h.jobcode,
        jobdesc: job?.jobdesc ?? '',
        deptcode: h.deptcode,
        deptname: dept?.deptname ?? '',
        effdate: h.effdate,
        salary: Number(h.salary ?? 0),
      }
    }),
  }
}

// getTopSalesReport() - require REP_TOPSALES right; list top individual sales transactions in date range
export async function getTopSalesReport(rawFilter?: Partial<DateRangeTopNFilterInput>) {
  await assertReportRights(['REP_TOPSALES'])
  const supabase = await createClient()

  const topN = rawFilter?.topN ?? 10
  const dateFrom = rawFilter?.dateFrom
  const dateTo = rawFilter?.dateTo

  let salesQuery = supabase
    .from('sales')
    .select(
      `
      transno,
      salesdate,
      custno,
      empno,
      customer:custno (custno, custname),
      employee:empno (empno, firstname, lastname)
    `
    )
    .eq('is_deleted', false)

  if (dateFrom) salesQuery = salesQuery.gte('salesdate', dateFrom)
  if (dateTo) salesQuery = salesQuery.lte('salesdate', dateTo)

  const { data: salesRows, error: salesErr } = await salesQuery
  if (salesErr) throw new Error(salesErr.message)

  const list = salesRows ?? []
  if (list.length === 0) return []

  const { data: balances, error: balErr } = await supabase
    .from('v_sale_balance')
    .select('transno, total_amount, paid_amount, open_balance') // <-- FIXED
    .in(
      'transno',
      list.map((s) => s.transno)
    )

  if (balErr) throw new Error(balErr.message)

  const balMap = new Map<string, { sale_total: number; paid_total: number; balance: number }>()
  for (const b of balances ?? []) {
    if (!b.transno) continue
    balMap.set(b.transno, {
      sale_total: Number(b.total_amount ?? 0),
      paid_total: Number(b.paid_amount ?? 0),
      balance: Number(b.open_balance ?? 0),
    })
  }

  return list
    .map((s) => {
      const cust = Array.isArray(s.customer) ? s.customer[0] : s.customer
      const emp = Array.isArray(s.employee) ? s.employee[0] : s.employee
      const fin = balMap.get(s.transno) ?? { sale_total: 0, paid_total: 0, balance: 0 }

      return {
        transno: s.transno,
        salesdate: s.salesdate,
        custno: s.custno,
        custname: cust?.custname ?? 'Unknown',
        empno: s.empno,
        salesperson: emp ? `${emp.lastname}, ${emp.firstname}` : s.empno,
        saleTotal: fin.sale_total,
        paidTotal: fin.paid_total,
        openBalance: fin.balance,
      }
    })
    .sort((a, b) => b.saleTotal - a.saleTotal)
    .slice(0, topN)
}
