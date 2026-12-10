// ==========================================
// CUSTOMER SERVICE
// ==========================================
import { createClient } from '@/lib/supabase/server'
import {
  CreateCustomerInput,
  UpdateCustomerInput,
  CustomerQueryInput,
} from '../../lib/validations/customer.schema'

// getCustomers() - list customers filtered by role visibility (Active only for User; All for Admin)
export async function getCustomers(rawQuery?: Partial<CustomerQueryInput>) {
  const supabase = await createClient()
  const page = rawQuery?.page ?? 1
  const limit = rawQuery?.limit ?? 100
  const status = rawQuery?.status ?? 'All'
  const q = rawQuery?.q?.trim()

  const from = (page - 1) * limit
  const to = from + limit - 1

  // RLS automatically restricts non-admins to is_deleted = false
  let query = supabase
    .from('customer')
    .select('*', { count: 'exact' })
    .order('custno', { ascending: true })
    .range(from, to)

  if (status === 'Active') {
    query = query.eq('is_deleted', false)
  } else if (status === 'Inactive') {
    query = query.eq('is_deleted', true)
  }

  if (q) {
    query = query.or(`custno.ilike.%${q}%,custname.ilike.%${q}%,address.ilike.%${q}%`)
  }

  const { data, error, count } = await query
  if (error) throw new Error(error.message)

  return {
    customers: data ?? [],
    total: count ?? 0,
    page,
    limit,
  }
}

// getCustomerByCustNo() - retrieve single customer by primary key
export async function getCustomerByCustNo(custNo: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('customer')
    .select('*')
    .eq('custno', custNo)
    .single()

  if (error) throw new Error(error.message)
  return data
}

// createCustomer() - generate custNo sequence, validate FK rules, and insert row
export async function createCustomer(input: CreateCustomerInput) {
  const supabase = await createClient()
  const custName = input.custName.trim()

  const { data: existing, error: dupError } = await supabase
    .from('customer')
    .select('custno, is_deleted')
    .ilike('custname', custName)
    .limit(1)
    .maybeSingle()

  if (dupError) throw new Error(dupError.message)
  if (existing) {
    throw new Error(
      `Duplicate customer: "${custName}" already exists as ${existing.custno}${existing.is_deleted ? ' (Inactive)' : ''}.`
    )
  }

  // Generate next sequence ID from 006_ids.sql
  const { data: nextCustNo, error: seqError } = await supabase.rpc('next_custno')
  if (seqError || !nextCustNo) {
    throw new Error(seqError?.message || 'Failed to generate customer number')
  }

  // DB triggers (002_audit.sql & 005_rls.sql) enforce CUST_ADD right & populate stamp/audit_log
  const { data, error } = await supabase
    .from('customer')
    .insert({
      custno: nextCustNo,
      custname: custName,
      address: input.address,
      payterm: input.payTerms,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

// updateCustomer() - update customer details and write stamp audit log
export async function updateCustomer(input: UpdateCustomerInput) {
  const supabase = await createClient()
  const custName = input.custName.trim()

  const { data: existing, error: dupError } = await supabase
    .from('customer')
    .select('custno, is_deleted')
    .ilike('custname', custName)
    .neq('custno', input.custNo)
    .limit(1)
    .maybeSingle()

  if (dupError) throw new Error(dupError.message)
  if (existing) {
    throw new Error(
      `Duplicate customer: "${custName}" already exists as ${existing.custno}${existing.is_deleted ? ' (Inactive)' : ''}.`
    )
  }

  const { data, error } = await supabase
    .from('customer')
    .update({
      custname: custName,
      address: input.address,
      payterm: input.payTerms,
    })
    .eq('custno', input.custNo)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

// softDeleteCustomer() - set is_deleted = true and write DELETE stamp log
export async function softDeleteCustomer(custNo: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('customer')
    .update({ is_deleted: true })
    .eq('custno', custNo)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

// restoreCustomer() - set is_deleted = false and write RESTORE stamp log
export async function restoreCustomer(custNo: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('customer')
    .update({ is_deleted: false })
    .eq('custno', custNo)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}