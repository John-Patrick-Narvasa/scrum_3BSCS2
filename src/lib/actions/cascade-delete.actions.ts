'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { requireRight } from '@/lib/services/auth.service'

export type CascadeEntityType =
  | 'customer'
  | 'product'
  | 'sales'
  | 'employee'
  | 'department'
  | 'job'

export interface ChildDependencyItem {
  table: string
  label: string
  detail: string
}

const schema = z.object({
  entityType: z.enum(['customer', 'product', 'sales', 'employee', 'department', 'job']),
  id: z.string().min(1),
})

const PARENT_RIGHT: Record<CascadeEntityType, string> = {
  customer: 'CUST_DEL',
  product: 'PROD_DEL',
  sales: 'SALE_DEL',
  employee: 'EMP_DEL',
  department: 'DEPT_DEL',
  job: 'JOB_DEL',
}

export async function getActiveChildrenAction(input: {
  entityType: CascadeEntityType
  id: string
}): Promise<{ success: boolean; children?: ChildDependencyItem[]; error?: string }> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: 'Invalid request parameters.' }
  }

  const { entityType, id } = parsed.data
  try {
    await requireRight(PARENT_RIGHT[entityType])
    const supabase = await createClient()
    const children: ChildDependencyItem[] = []

    if (entityType === 'customer') {
      const { data: salesRows } = await supabase
        .from('sales')
        .select('transno, salesdate')
        .eq('custno', id)
        .eq('is_deleted', false)
      for (const s of salesRows ?? []) {
        children.push({
          table: 'Sales Order',
          label: s.transno,
          detail: `Date: ${s.salesdate ?? '-'}`,
        })
      }
      const transNos = (salesRows ?? []).map((s) => s.transno)
      if (transNos.length > 0) {
        const { data: payRows } = await supabase
          .from('payment')
          .select('orno, transno, amount, paydate')
          .in('transno', transNos)
          .eq('is_deleted', false)
        for (const p of payRows ?? []) {
          children.push({
            table: 'Payment Receipt',
            label: p.orno,
            detail: `Order ${p.transno} · $${Number(p.amount ?? 0).toFixed(2)} (${p.paydate ?? '-'})`,
          })
        }
      }
    } else if (entityType === 'product') {
      const { data: priceRows } = await supabase
        .from('pricehist')
        .select('effdate, unitprice')
        .eq('prodcode', id)
        .eq('is_deleted', false)
      for (const pr of priceRows ?? []) {
        children.push({
          table: 'Price History',
          label: pr.effdate,
          detail: `Unit Price: $${Number(pr.unitprice ?? 0).toFixed(2)}`,
        })
      }
      const { data: lineRows } = await supabase
        .from('salesdetail')
        .select('transno, quantity')
        .eq('prodcode', id)
        .eq('is_deleted', false)
      for (const l of lineRows ?? []) {
        children.push({
          table: 'Sales Line Item',
          label: l.transno,
          detail: `Qty: ${l.quantity ?? 0}`,
        })
      }
    } else if (entityType === 'sales') {
      const { data: payRows } = await supabase
        .from('payment')
        .select('orno, paydate, amount')
        .eq('transno', id)
        .eq('is_deleted', false)
      for (const p of payRows ?? []) {
        children.push({
          table: 'Payment Receipt',
          label: p.orno,
          detail: `$${Number(p.amount ?? 0).toFixed(2)} (${p.paydate ?? '-'})`,
        })
      }
    } else if (entityType === 'employee') {
      const { data: jhistRows } = await supabase
        .from('jobhistory')
        .select('effdate, jobcode, deptcode')
        .eq('empno', id)
        .eq('is_deleted', false)
      for (const jh of jhistRows ?? []) {
        children.push({
          table: 'Job History',
          label: `${jh.deptcode}/${jh.jobcode}`,
          detail: `Eff. Date: ${jh.effdate}`,
        })
      }
      const { data: salesRows } = await supabase
        .from('sales')
        .select('transno, salesdate')
        .eq('empno', id)
        .eq('is_deleted', false)
      for (const s of salesRows ?? []) {
        children.push({
          table: 'Sales Order',
          label: s.transno,
          detail: `Date: ${s.salesdate ?? '-'}`,
        })
      }
    } else if (entityType === 'department') {
      const { data: jhistRows } = await supabase
        .from('jobhistory')
        .select('empno, jobcode, effdate')
        .eq('deptcode', id)
        .eq('is_deleted', false)
      for (const jh of jhistRows ?? []) {
        children.push({
          table: 'Job History',
          label: `Emp ${jh.empno} (${jh.jobcode})`,
          detail: `Eff. Date: ${jh.effdate}`,
        })
      }
    } else if (entityType === 'job') {
      const { data: jhistRows } = await supabase
        .from('jobhistory')
        .select('empno, deptcode, effdate')
        .eq('jobcode', id)
        .eq('is_deleted', false)
      for (const jh of jhistRows ?? []) {
        children.push({
          table: 'Job History',
          label: `Emp ${jh.empno} (${jh.deptcode})`,
          detail: `Eff. Date: ${jh.effdate}`,
        })
      }
    }

    return { success: true, children }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to inspect related records.',
    }
  }
}

export async function cascadeSoftDeleteAction(input: {
  entityType: CascadeEntityType
  id: string
}): Promise<{ success: boolean; message?: string; error?: string }> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: 'Invalid request parameters.' }
  }

  const { entityType, id } = parsed.data
  try {
    await requireRight(PARENT_RIGHT[entityType])
    const supabase = await createClient()

    if (entityType === 'customer') {
      const { data: salesRows } = await supabase
        .from('sales')
        .select('transno')
        .eq('custno', id)
        .eq('is_deleted', false)
      const transNos = (salesRows ?? []).map((s) => s.transno)
      if (transNos.length > 0) {
        const { error: payErr } = await supabase
          .from('payment')
          .update({ is_deleted: true })
          .in('transno', transNos)
          .eq('is_deleted', false)
        if (payErr) throw new Error(payErr.message)

        const { error: lineErr } = await supabase
          .from('salesdetail')
          .update({ is_deleted: true })
          .in('transno', transNos)
          .eq('is_deleted', false)
        if (lineErr) throw new Error(lineErr.message)

        const { error: saleErr } = await supabase
          .from('sales')
          .update({ is_deleted: true })
          .in('transno', transNos)
          .eq('is_deleted', false)
        if (saleErr) throw new Error(saleErr.message)
      }
      const { error } = await supabase
        .from('customer')
        .update({ is_deleted: true })
        .eq('custno', id)
      if (error) throw new Error(error.message)
      revalidatePath('/dashboard/customer')
      revalidatePath('/dashboard/sales/orders')
      revalidatePath('/dashboard/sales/payments')
    } else if (entityType === 'product') {
      const { error: priceErr } = await supabase
        .from('pricehist')
        .update({ is_deleted: true })
        .eq('prodcode', id)
        .eq('is_deleted', false)
      if (priceErr) throw new Error(priceErr.message)

      const { error: lineErr } = await supabase
        .from('salesdetail')
        .update({ is_deleted: true })
        .eq('prodcode', id)
        .eq('is_deleted', false)
      if (lineErr) throw new Error(lineErr.message)

      const { error } = await supabase
        .from('product')
        .update({ is_deleted: true })
        .eq('prodcode', id)
      if (error) throw new Error(error.message)
      revalidatePath('/dashboard/product/catalog')
      revalidatePath('/dashboard/product/pricing')
      revalidatePath('/dashboard/sales/orders')
    } else if (entityType === 'sales') {
      const { error: payErr } = await supabase
        .from('payment')
        .update({ is_deleted: true })
        .eq('transno', id)
        .eq('is_deleted', false)
      if (payErr) throw new Error(payErr.message)

      const { error: lineErr } = await supabase
        .from('salesdetail')
        .update({ is_deleted: true })
        .eq('transno', id)
        .eq('is_deleted', false)
      if (lineErr) throw new Error(lineErr.message)

      const { error } = await supabase
        .from('sales')
        .update({ is_deleted: true })
        .eq('transno', id)
      if (error) throw new Error(error.message)
      revalidatePath('/dashboard/sales/orders')
      revalidatePath('/dashboard/sales/payments')
    } else if (entityType === 'employee') {
      const { error: jhErr } = await supabase
        .from('jobhistory')
        .update({ is_deleted: true })
        .eq('empno', id)
        .eq('is_deleted', false)
      if (jhErr) throw new Error(jhErr.message)

      const { data: salesRows } = await supabase
        .from('sales')
        .select('transno')
        .eq('empno', id)
        .eq('is_deleted', false)
      const transNos = (salesRows ?? []).map((s) => s.transno)
      if (transNos.length > 0) {
        const { error: payErr } = await supabase
          .from('payment')
          .update({ is_deleted: true })
          .in('transno', transNos)
          .eq('is_deleted', false)
        if (payErr) throw new Error(payErr.message)

        const { error: lineErr } = await supabase
          .from('salesdetail')
          .update({ is_deleted: true })
          .in('transno', transNos)
          .eq('is_deleted', false)
        if (lineErr) throw new Error(lineErr.message)

        const { error: saleErr } = await supabase
          .from('sales')
          .update({ is_deleted: true })
          .in('transno', transNos)
          .eq('is_deleted', false)
        if (saleErr) throw new Error(saleErr.message)
      }

      const { error } = await supabase
        .from('employee')
        .update({ is_deleted: true })
        .eq('empno', id)
      if (error) throw new Error(error.message)
      revalidatePath('/dashboard/hr/employees')
      revalidatePath('/dashboard/hr/history')
      revalidatePath('/dashboard/sales/orders')
    } else if (entityType === 'department') {
      const { error: jhErr } = await supabase
        .from('jobhistory')
        .update({ is_deleted: true })
        .eq('deptcode', id)
        .eq('is_deleted', false)
      if (jhErr) throw new Error(jhErr.message)

      const { error } = await supabase
        .from('department')
        .update({ is_deleted: true })
        .eq('deptcode', id)
      if (error) throw new Error(error.message)
      revalidatePath('/dashboard/hr/departments')
      revalidatePath('/dashboard/hr/history')
    } else if (entityType === 'job') {
      const { error: jhErr } = await supabase
        .from('jobhistory')
        .update({ is_deleted: true })
        .eq('jobcode', id)
        .eq('is_deleted', false)
      if (jhErr) throw new Error(jhErr.message)

      const { error } = await supabase
        .from('job')
        .update({ is_deleted: true })
        .eq('jobcode', id)
      if (error) throw new Error(error.message)
      revalidatePath('/dashboard/hr/jobs')
      revalidatePath('/dashboard/hr/history')
    }

    return {
      success: true,
      message: `${id} and its active related records were deactivated.`,
    }
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : 'Failed to deactivate related records. Ensure you have permission on child tables.',
    }
  }
}
