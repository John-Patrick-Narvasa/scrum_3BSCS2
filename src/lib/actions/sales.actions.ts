// ==========================================
// SALES ACTIONS
// ==========================================
// import sales schema validation rules
'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getCurrentAuthUserContext, requireRight } from '@/lib/services/auth.service'
import {
  createSaleSchema,
  updateSaleHeaderSchema,
  saleTransNoSchema,
  addSaleLineSchema,
  updateSaleLineSchema,
  saleLineKeySchema,
  CreateSaleInput,
  UpdateSaleHeaderInput,
  SaleTransNoInput,
  AddSaleLineInput,
  UpdateSaleLineInput,
  SaleLineKeyInput,
} from '@/lib/validations/sales.schema'
import {
  createSale,
  updateSaleHeader,
  softDeleteSale,
  restoreSale,
  addSaleLine,
  updateSaleLine,
  softDeleteSaleLine,
  restoreSaleLine,
  getSaleDetails,
} from '@/lib/services/sales.service'

async function assertAdminOrSuperadmin() {
  const ctx = await getCurrentAuthUserContext()
  const role = ctx?.profile?.role
  if (role !== 'admin' && role !== 'superadmin') {
    throw new Error('Only Admin or Superadmin can restore soft-deleted sales records.')
  }
}

function revalidateSalesRoutes() {
  revalidatePath('/dashboard/sales/orders')
  revalidatePath('/dashboard/sales/new-order')
  revalidatePath('/dashboard/sales/payments')
  revalidatePath('/dashboard/reports')
}

// TRANSACTION HEADER ACTIONS
// createSaleAction - require SALE_ADD right; invoke create_sale RPC to create header and lines atomically
export async function createSaleAction(input: CreateSaleInput) {
  const validation = createSaleSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('SALE_ADD')
    const transNo = await createSale(validation.data)
    revalidateSalesRoutes()
    return {
      success: true,
      transNo,
      message: `Sales order ${transNo} created successfully.`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create sales transaction',
    }
  }
}

// updateSaleHeaderAction - require SALE_EDIT right; update sale header info
export async function updateSaleHeaderAction(input: UpdateSaleHeaderInput) {
  const validation = updateSaleHeaderSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('SALE_EDIT')
    const data = await updateSaleHeader(validation.data)
    revalidateSalesRoutes()
    return {
      success: true,
      data,
      message: `Sales order ${data.transno} header updated.`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update sale header',
    }
  }
}

// deleteSaleAction - require SALE_DEL right; soft-delete sale transaction
export async function deleteSaleAction(input: SaleTransNoInput) {
  const validation = saleTransNoSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('SALE_DEL')
    await softDeleteSale(validation.data.transNo)
    revalidateSalesRoutes()
    return {
      success: true,
      message: `Sales order ${validation.data.transNo} deactivated.`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete sale',
    }
  }
}

// restoreSaleAction - require Admin/Superadmin role & SALE_DEL right; restore soft-deleted sale
export async function restoreSaleAction(input: SaleTransNoInput) {
  const validation = saleTransNoSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('SALE_DEL')
    await assertAdminOrSuperadmin()
    await restoreSale(validation.data.transNo)
    revalidateSalesRoutes()
    return {
      success: true,
      message: `Sales order ${validation.data.transNo} restored.`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to restore sale',
    }
  }
}

export async function getSaleDetailsAction(transNo: string) {
  try {
    const lines = await getSaleDetails(transNo, true)
    return { success: true, data: lines }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to load order details',
    }
  }
}


// LINE DETAIL ACTIONS
// addSaleLineAction - require SDTL_ADD right; add new product line to existing sale
export async function addSaleLineAction(input: AddSaleLineInput) {
  const validation = addSaleLineSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('SDTL_ADD')
    const data = await addSaleLine(validation.data)
    revalidateSalesRoutes()
    return {
      success: true,
      data,
      message: `Added ${validation.data.prodCode} (qty ${validation.data.quantity}) to ${validation.data.transNo}.`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to add line item',
    }
  }
}

// updateSaleLineAction - require SDTL_EDIT right; invoke update_sale_line RPC (prevents total < active payments)
export async function updateSaleLineAction(input: UpdateSaleLineInput) {
  const validation = updateSaleLineSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('SDTL_EDIT')
    await updateSaleLine(validation.data)
    revalidateSalesRoutes()
    return {
      success: true,
      message: `Updated ${validation.data.prodCode} quantity on ${validation.data.transNo}.`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update line item',
    }
  }
}

// deleteSaleLineAction - require SDTL_DEL right; invoke delete_sale_line RPC (soft-delete line)
export async function deleteSaleLineAction(input: SaleLineKeyInput) {
  const validation = saleLineKeySchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('SDTL_DEL')
    await softDeleteSaleLine(validation.data)
    revalidateSalesRoutes()
    return {
      success: true,
      message: `Removed ${validation.data.prodCode} from ${validation.data.transNo}.`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to remove line item',
    }
  }
}

// restoreSaleLineAction - require Admin/Superadmin role & SDTL_DEL right; restore detail line
export async function restoreSaleLineAction(input: SaleLineKeyInput) {
  const validation = saleLineKeySchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('SDTL_DEL')
    await assertAdminOrSuperadmin()
    await restoreSaleLine(validation.data)
    revalidateSalesRoutes()
    return {
      success: true,
      message: `Restored ${validation.data.prodCode} on ${validation.data.transNo}.`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to restore line item',
    }
  }
}

export async function getCustomerPreviousOrdersAction(custNo: string) {
  try {
    const ctx = await requireRight('SALE_ADD')
    if (!custNo.trim()) return { success: true, orders: [] as any[] }

    // Scope copy-from-previous-order history to the currently signed-in user account
    const fullName = `${ctx.profile?.firstname ?? ''} ${ctx.profile?.lastname ?? ''}`.trim()
    if (!fullName) return { success: true, orders: [] as any[] }

    const escapedName = fullName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const ownerStampPattern = new RegExp(
      `^(?:ADD|EDIT|RESTORE) ${escapedName} \\d{4}-\\d{2}-\\d{2}\\b`
    )

    const supabase = await createClient()
    const { data, error } = await supabase
      .from('sales')
      .select(
        `
        transno,
        salesdate,
        stamp,
        salesdetail (
          prodcode,
          quantity,
          is_deleted
        )
      `
      )
      .eq('custno', custNo)
      .eq('is_deleted', false)
      .like('stamp', `% ${fullName} %`)
      .order('salesdate', { ascending: false })
      .order('transno', { ascending: false })
      .limit(25)

    if (error) return { success: false, orders: [] as any[], error: error.message }

    const orders = (data ?? [])
      .filter((s: any) => typeof s.stamp === 'string' && ownerStampPattern.test(s.stamp))
      .map((s: any) => ({
        transno: s.transno,
        salesdate: s.salesdate,
        lines: (s.salesdetail ?? [])
          .filter((l: any) => !l.is_deleted)
          .map((l: any) => ({
            prodCode: l.prodcode,
            quantity: Number(l.quantity) || 1,
          })),
      }))
      .filter((o: any) => o.lines.length > 0)
      .slice(0, 10)

    return { success: true, orders }
  } catch (err) {
    return {
      success: false,
      orders: [] as any[],
      error: err instanceof Error ? err.message : 'Failed to load previous orders',
    }
  }
}
