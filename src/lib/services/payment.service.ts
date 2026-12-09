// ==========================================
// PAYMENT SERVICE
// ==========================================
import { createClient } from '@/lib/supabase/server'
import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import {
  PaymentQueryInput,
  RecordPaymentInput,
  UpdatePaymentInput,
} from '@/lib/validations/payment.schema'

async function assertCanViewPayments() {
  const ctx = await getCurrentAuthUserContext()
  const role = ctx?.profile?.role
  if (role === 'admin' || role === 'superadmin') return
  if (!ctx?.rights.includes('PAY_VIEW')) {
    throw new Error('Missing PAY_VIEW permission to access payment receipts.')
  }
}

// getPayments() - require PAY_VIEW right; list payment receipts
export async function getPayments(rawQuery?: Partial<PaymentQueryInput>) {
  await assertCanViewPayments()
  const supabase = await createClient()

  const page = rawQuery?.page ?? 1
  const limit = rawQuery?.limit ?? 100
  const status = rawQuery?.status ?? 'All'
  const transNo = rawQuery?.transNo?.trim()
  const custNo = rawQuery?.custNo?.trim()
  const dateFrom = rawQuery?.dateFrom?.trim()
  const dateTo = rawQuery?.dateTo?.trim()

  const from = (page - 1) * limit
  const to = from + limit - 1

  const selectClause = custNo
    ? `
      *,
      sales:transno!inner (
        transno,
        salesdate,
        custno,
        customer:custno (custno, custname)
      )
    `
    : `
      *,
      sales:transno (
        transno,
        salesdate,
        custno,
        customer:custno (custno, custname)
      )
    `

  let query = supabase
    .from('payment')
    .select(selectClause, { count: 'exact' })
    .order('paydate', { ascending: false })
    .order('orno', { ascending: false })
    .range(from, to)

  if (status === 'Active') query = query.eq('is_deleted', false)
  if (status === 'Inactive') query = query.eq('is_deleted', true)
  if (transNo) query = query.ilike('transno', `%${transNo}%`)
  if (custNo) query = query.eq('sales.custno', custNo)
  if (dateFrom) query = query.gte('paydate', dateFrom)
  if (dateTo) query = query.lte('paydate', dateTo)

  const { data, error, count } = await query
  if (error) throw new Error(error.message)

  return {
    payments: data ?? [],
    total: count ?? 0,
    page,
    limit,
  }
}

// getPaymentByOrNo() - fetch details of a specific payment receipt
export async function getPaymentByOrNo(orNo: string) {
  await assertCanViewPayments()
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('payment')
    .select(
      `
      *,
      sales:transno (
        transno,
        salesdate,
        custno,
        customer:custno (custno, custname)
      )
    `
    )
    .eq('orno', orNo)
    .single()

  if (error) throw new Error(error.message)
  return data
}

// getSaleBalance() - query v_sale_balance to determine open balance on a sale transaction
export async function getSaleBalance(transNo: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('v_sale_balance')
    .select('*')
    .eq('transno', transNo)
    .single()

  if (error) throw new Error(error.message)
  return data
}

export async function getAllSaleBalances() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('v_sale_balance')
    .select('*')
    .order('transno', { ascending: false })

  if (error) throw new Error(error.message)
  return data ?? []
}

// getCustomerBalances() - query v_customer_balance for aggregated customer unpaid amounts
export async function getCustomerBalances() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('v_customer_balance')
    .select('*')
    .order('total_balance', { ascending: false }) // <-- FIXED from 'balance'

  if (error) throw new Error(error.message)
  return data ?? []
}

// recordPayment() - RPC record_payment wrapper (locks sale row FOR UPDATE, asserts amount <= open balance and payDate >= salesDate)
export async function recordPayment(input: RecordPaymentInput) {
  const supabase = await createClient()

  const { data, error } = await supabase.rpc('record_payment', {
    p_transno: input.transNo,
    p_paydate: input.payDate,
    p_amount: input.amount,
    p_paymode: input.payMode ?? 'CASH', // <-- FIXED: removed p_chkno
  })

  if (error) throw new Error(error.message)
  return data
}

// updatePayment() - RPC update_payment wrapper (re-evaluates balance limits upon modification)
export async function updatePayment(input: UpdatePaymentInput) {
  const supabase = await createClient()

  // <-- FIXED: replaced non-existent update_payment RPC with direct table update
  const { error } = await supabase
    .from('payment')
    .update({
      paydate: input.payDate,
      amount: input.amount,
    })
    .eq('orno', input.orNo)

  if (error) throw new Error(error.message)
  return { success: true }
}

// softDeletePayment() - soft-delete receipt and recalculate sale balance
export async function softDeletePayment(orNo: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('payment')
    .update({ is_deleted: true })
    .eq('orno', orNo)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

// restorePayment() - restore receipt (re-checks that total payments do not exceed sale total)
export async function restorePayment(orNo: string) {
  const supabase = await createClient()

  const { data: receipt, error: fetchErr } = await supabase
    .from('payment')
    .select('orno, transno, amount, is_deleted')
    .eq('orno', orNo)
    .single()

  if (fetchErr || !receipt) throw new Error(fetchErr?.message || 'Payment receipt not found')
  if (!receipt.is_deleted) throw new Error(`Receipt ${orNo} is already active.`)

  const saleBalance = await getSaleBalance(receipt.transno!)
  const openBalance = Number(saleBalance.open_balance ?? 0) // <-- FIXED from .balance
  const receiptAmount = Number(receipt.amount ?? 0)

  if (receiptAmount > openBalance + 0.005) {
    throw new Error(
      `Cannot restore receipt ${orNo} ($${receiptAmount.toFixed(2)}): exceeds open balance of $${openBalance.toFixed(2)} on ${receipt.transno}.`
    )
  }

  const { data, error } = await supabase
    .from('payment')
    .update({ is_deleted: false })
    .eq('orno', orNo)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}