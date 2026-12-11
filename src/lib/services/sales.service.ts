// ==========================================
// SALES SERVICE
// ==========================================
import { createClient } from '@/lib/supabase/server'
import { trySoftDeleteRpc } from '@/lib/services/soft-delete.helper'
import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import {
  SalesQueryInput,
  CreateSaleInput,
  UpdateSaleHeaderInput,
  AddSaleLineInput,
  UpdateSaleLineInput,
  SaleLineKeyInput,
} from '@/lib/validations/sales.schema'

async function assertCanViewSaleDetails() {
  const ctx = await getCurrentAuthUserContext()
  const role = ctx?.profile?.role
  if (role === 'admin' || role === 'superadmin') return
  if (!ctx?.rights.includes('SDTL_VIEW')) {
    throw new Error('Missing SDTL_VIEW permission to inspect order line details.')
  }
}

// getSales() - list sales headers with calculated totals (reads v_sale_total)
export async function getSales(rawQuery?: Partial<SalesQueryInput>) {
  const supabase = await createClient()
  const page = rawQuery?.page ?? 1
  const limit = rawQuery?.limit ?? 100
  const status = rawQuery?.status ?? 'All'
  const q = rawQuery?.q?.trim()
  const custNo = rawQuery?.custNo?.trim()
  const dateFrom = rawQuery?.dateFrom?.trim()
  const dateTo = rawQuery?.dateTo?.trim()

  const from = (page - 1) * limit
  const to = from + limit - 1

  let query = supabase
    .from('sales')
    .select(
      `
      *,
      customer:custno (custno, custname, payterm),
      employee:empno (empno, firstname, lastname)
    `,
      { count: 'exact' }
    )
    .order('salesdate', { ascending: false })
    .order('transno', { ascending: false })
    .range(from, to)

  if (status === 'Active') query = query.eq('is_deleted', false)
  if (status === 'Inactive') query = query.eq('is_deleted', true)
  if (q) query = query.ilike('transno', `%${q}%`)
  if (custNo) query = query.eq('custno', custNo)
  if (dateFrom) query = query.gte('salesdate', dateFrom)
  if (dateTo) query = query.lte('salesdate', dateTo)

  const { data: salesRows, error, count } = await query
  if (error) throw new Error(error.message)

  const list = salesRows ?? []
  const transNos = list.map((s) => s.transno)

  // Attach calculated totals & open balances from v_sale_balance
  const balanceMap = new Map<string, { sale_total: number; paid_total: number; balance: number }>()
  if (transNos.length > 0) {
    const { data: balances, error: balErr } = await supabase
          .from('v_sale_balance')
          .select('transno, total_amount, paid_amount, open_balance') // <-- FIXED
          .in('transno', transNos)

    if (balErr) throw new Error(balErr.message)
    for (const b of balances ?? []) {
      if (!b.transno) continue
      balanceMap.set(b.transno, {
        sale_total: Number(b.total_amount ?? 0),
        paid_total: Number(b.paid_amount ?? 0),
        balance: Number(b.open_balance ?? 0),
      })
    }
  }

  const enriched = list.map((s) => {
    const bal = balanceMap.get(s.transno)
    return {
      ...s,
      sale_total: bal?.sale_total ?? 0,
      paid_total: bal?.paid_total ?? 0,
      balance: bal?.balance ?? 0,
    }
  })

  return {
    sales: enriched,
    total: count ?? 0,
    page,
    limit,
  }
}

// getSaleByTransNo() - fetch single sales header by transNo
export async function getSaleByTransNo(transNo: string) {
  const supabase = await createClient()

  const [saleRes, balRes] = await Promise.all([
    supabase
      .from('sales')
      .select(
        `
        *,
        customer:custno (custno, custname, address, payterm),
        employee:empno (empno, firstname, lastname)
      `
      )
      .eq('transno', transNo)
      .single(),
    supabase
      .from('v_sale_balance')
      .select('total_amount, paid_amount, open_balance')
      .eq('transno', transNo)
      .maybeSingle(),
  ])

  if (saleRes.error) throw new Error(saleRes.error.message)

  return {
    ...saleRes.data,
    sale_total: Number(balRes.data?.total_amount ?? 0),
    paid_total: Number(balRes.data?.paid_amount ?? 0),
    balance: Number(balRes.data?.open_balance ?? 0),
  }
}

// getSaleDetails() - require SDTL_VIEW right; fetch detail lines (v_saleline) for a sale
export async function getSaleDetails(transNo: string, includeInactive = true) {
  await assertCanViewSaleDetails()
  const supabase = await createClient()

  // Query salesdetail joined with product & historical price lookup, or v_saleline
  let query = supabase
    .from('salesdetail')
    .select(
      `
      *,
      product:prodcode (prodcode, description, unit)
    `
    )
    .eq('transno', transNo)
    .order('prodcode', { ascending: true })

  if (!includeInactive) {
    query = query.eq('is_deleted', false)
  }

  const [{ data: rawLines, error }, { data: viewLines }] = await Promise.all([
    query,
    supabase.from('v_saleline').select('*').eq('transno', transNo),
  ])

  if (error) throw new Error(error.message)

  const priceViewMap = new Map<string, { unitprice: number; line_total: number }>()
  for (const vl of viewLines ?? []) {
    if (!vl.prodcode) continue
    priceViewMap.set(vl.prodcode, {
      unitprice: Number(vl.unitprice ?? 0),
      line_total: Number(vl.amount ?? 0), // <-- FIXED: v_saleline uses 'amount', not 'line_total'
    })
  }

  return (rawLines ?? []).map((line) => {
    const computed = priceViewMap.get(line.prodcode)
    return {
      ...line,
      unitprice: computed?.unitprice ?? null,
      line_total: computed?.line_total ?? null,
    }
  })
}

// getSalesLookups() - fetch lightweight active customer, employee, and product dropdown items for sales form
export async function getSalesLookups() {
  const supabase = await createClient()
  const today = new Date().toISOString().split('T')[0]

  const [custRes, empRes, prodRes, priceRes] = await Promise.all([
    supabase
      .from('customer')
      .select('custno, custname, payterm')
      .eq('is_deleted', false)
      .order('custname', { ascending: true }),
    supabase
      .from('employee')
      .select('empno, firstname, lastname')
      .eq('is_deleted', false)
      .is('sepdate', null)
      .order('lastname', { ascending: true }),
    supabase
      .from('product')
      .select('prodcode, description, unit')
      .eq('is_deleted', false)
      .order('description', { ascending: true }),
    supabase
      .from('pricehist')
      .select('prodcode, effdate, unitprice')
      .eq('is_deleted', false)
      .lte('effdate', today)
      .order('effdate', { ascending: false }),
  ])

  if (custRes.error) throw new Error(custRes.error.message)
  if (empRes.error) throw new Error(empRes.error.message)
  if (prodRes.error) throw new Error(prodRes.error.message)

  const latestPrice = new Map<string, number>()
  for (const p of priceRes.data ?? []) {
    if (!latestPrice.has(p.prodcode)) {
      latestPrice.set(p.prodcode, Number(p.unitprice))
    }
  }

  const products = (prodRes.data ?? []).map((p) => ({
    ...p,
    currentPrice: latestPrice.get(p.prodcode) ?? null,
  }))

  return {
    customers: custRes.data ?? [],
    employees: empRes.data ?? [],
    products,
  }
}


// createSale() - RPC create_sale wrapper (auto-generates transNo, validates active employee, fetches effective price on salesDate, inserts header + lines in single transaction)
export async function createSale(input: CreateSaleInput) {
  const supabase = await createClient()

  const { data: transNo, error } = await supabase.rpc('create_sale', {
    p_salesdate: input.header.salesDate,
    p_custno: input.header.custNo,
    p_empno: input.header.empNo,
    p_lines: input.lines.map((l) => ({
      prodcode: l.prodCode,
      qty: l.quantity, // <-- CRITICAL FIX: 008_rpc.sql expects 'qty', not 'quantity'
    })),
  })

  if (error) throw new Error(error.message)
  return transNo
}
// updateSaleHeader() - update customer/employee/salesDate header details
export async function updateSaleHeader(input: UpdateSaleHeaderInput) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('sales')
    .update({
      salesdate: input.salesDate,
      custno: input.custNo,
      empno: input.empNo,
    })
    .eq('transno', input.transNo)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

// softDeleteSale() - soft-delete sales header and details (retains historical links)
export async function softDeleteSale(transNo: string) {
  const supabase = await createClient()

  // Guard against deactivating a sale that still has active payment receipts
  const { count: activePayments, error: payCheckErr } = await supabase
    .from('payment')
    .select('*', { count: 'exact', head: true })
    .eq('transno', transNo)
    .eq('is_deleted', false)

  if (payCheckErr) throw new Error(payCheckErr.message)
  if ((activePayments ?? 0) > 0) {
    throw new Error(
      `Cannot deactivate sale ${transNo}: ${activePayments} active payment receipt(s) exist. Deactivate the payments first.`
    )
  }

  // Soft-delete detail lines first, then header
  const { error: lineErr } = await supabase
    .from('salesdetail')
    .update({ is_deleted: true })
    .eq('transno', transNo)
    .eq('is_deleted', false)

  if (lineErr) throw new Error(lineErr.message)

  const { error } = await supabase
    .from('sales')
    .update({ is_deleted: true })
    .eq('transno', transNo)

  if (error) throw new Error(error.message)
  return { transno: transNo, is_deleted: true }
}

// restoreSale() - restore sales header and detail lines
export async function restoreSale(transNo: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('sales')
    .update({ is_deleted: false })
    .eq('transno', transNo)
    .select()
    .single()

  if (error) throw new Error(error.message)

  const { error: lineErr } = await supabase
    .from('salesdetail')
    .update({ is_deleted: false })
    .eq('transno', transNo)

  if (lineErr) throw new Error(lineErr.message)
  return data
}


// addSaleLine() - insert new line item using price in force at salesDate
export async function addSaleLine(input: AddSaleLineInput) {
  const supabase = await createClient()

  // Verify sale exists, is active, and product has an effective price on salesDate
  const { data: sale, error: saleErr } = await supabase
    .from('sales')
    .select('transno, salesdate, is_deleted')
    .eq('transno', input.transNo)
    .single()

  if (saleErr || !sale) throw new Error('Sales transaction not found.')
  if (sale.is_deleted) throw new Error('Cannot add line items to a voided sale.')

  const { data: effPrice, error: priceErr } = await supabase.rpc('get_price_as_of', {
    p_prodcode: input.prodCode,
    p_as_of_date: sale.salesdate!, // <-- FIXED from p_date
  })

  if (priceErr) throw new Error(priceErr.message)
  if (effPrice === null) {
    throw new Error(
      `Product ${input.prodCode} has no effective price in force on sale date ${sale.salesdate}.`
    )
  }

  // If line already exists (including soft-deleted), reactivate or reject duplicate
  const { data: existing } = await supabase
    .from('salesdetail')
    .select('transno, prodcode, is_deleted')
    .eq('transno', input.transNo)
    .eq('prodcode', input.prodCode)
    .maybeSingle()

  if (existing && !existing.is_deleted) {
    throw new Error(`Product ${input.prodCode} is already on ${input.transNo}. Edit its quantity instead.`)
  }

  if (existing && existing.is_deleted) {
    const { data, error } = await supabase
      .from('salesdetail')
      .update({ quantity: input.quantity, is_deleted: false })
      .eq('transno', input.transNo)
      .eq('prodcode', input.prodCode)
      .select()
      .single()

    if (error) throw new Error(error.message)
    return data
  }

  const { data, error } = await supabase
    .from('salesdetail')
    .insert({
      transno: input.transNo,
      prodcode: input.prodCode,
      quantity: input.quantity,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

// updateSaleLine() - RPC update_sale_line wrapper (adjusts quantity, verifies total >= sum of active payments)
export async function updateSaleLine(input: UpdateSaleLineInput) {
  const supabase = await createClient()

  // Invokes update_sale_line RPC from 008_rpc.sql (verifies new sale total >= active payments)
  const { error } = await supabase.rpc('update_sale_line', {
    p_transno: input.transNo,
    p_prodcode: input.prodCode,
    p_quantity: input.quantity,
  })

  if (error) throw new Error(error.message)
  return { success: true }
}

// softDeleteSaleLine() - RPC soft_delete_record wrapper with direct update fallback
export async function softDeleteSaleLine(key: SaleLineKeyInput) {
  const supabase = await createClient()

  const { handled } = await trySoftDeleteRpc(supabase, {
    p_entity: 'salesdetail',
    p_key1: key.transNo,
    p_key2: key.prodCode,
  })

  if (!handled) {
    const { error } = await supabase
      .from('salesdetail')
      .update({ is_deleted: true })
      .eq('transno', key.transNo)
      .eq('prodcode', key.prodCode)

    if (error) throw new Error(error.message)
  }

  return { success: true }
}

// restoreSaleLine() - restore detail line item
export async function restoreSaleLine(key: SaleLineKeyInput) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('salesdetail')
    .update({ is_deleted: false })
    .eq('transno', key.transNo)
    .eq('prodcode', key.prodCode)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}
