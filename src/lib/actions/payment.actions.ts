// ==========================================
// PAYMENT ACTIONS
// ==========================================
// import payment schema validation rules
'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentAuthUserContext, requireRight } from '@/lib/services/auth.service'
import {
  recordPaymentSchema,
  updatePaymentSchema,
  paymentOrNoSchema,
  RecordPaymentInput,
  UpdatePaymentInput,
  PaymentOrNoInput,
} from '@/lib/validations/payment.schema'
import {
  recordPayment,
  updatePayment,
  softDeletePayment,
  restorePayment,
  getSaleBalance,
} from '@/lib/services/payment.service'

async function assertAdminOrSuperadmin() {
  const ctx = await getCurrentAuthUserContext()
  const role = ctx?.profile?.role
  if (role !== 'admin' && role !== 'superadmin') {
    throw new Error('Only Admin or Superadmin can restore soft-deleted payment receipts.')
  }
}

function revalidatePaymentRoutes() {
  revalidatePath('/dashboard/sales/payments')
  revalidatePath('/dashboard/sales/orders')
  revalidatePath('/dashboard/reports')
}


// RECEIPT & PAYMENT TRANSACTIONS
// recordPaymentAction - require PAY_ADD right; execute record_payment RPC (verifies balance & payDate)
export async function recordPaymentAction(input: RecordPaymentInput) {
  const validation = recordPaymentSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('PAY_ADD')
    const orNo = await recordPayment(validation.data)
    revalidatePaymentRoutes()
    return {
      success: true,
      orNo,
      message: `Payment recorded${orNo ? ` (OR #${orNo})` : ''} for ${validation.data.transNo}.`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to record payment',
    }
  }
}

// updatePaymentAction - require PAY_EDIT right; execute update_payment RPC
export async function updatePaymentAction(input: UpdatePaymentInput) {
  const validation = updatePaymentSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('PAY_EDIT')
    await updatePayment(validation.data)
    revalidatePaymentRoutes()
    return {
      success: true,
      message: `Payment receipt ${validation.data.orNo} updated.`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update payment',
    }
  }
}

// deletePaymentAction - require PAY_DEL right; soft-delete official receipt (OR)
export async function deletePaymentAction(input: PaymentOrNoInput) {
  const validation = paymentOrNoSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('PAY_DEL')
    await softDeletePayment(validation.data.orNo)
    revalidatePaymentRoutes()
    return {
      success: true,
      message: `Official receipt ${validation.data.orNo} voided (soft-deleted).`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete payment',
    }
  }
}

// restorePaymentAction - require Admin/Superadmin role & PAY_DEL right; restore payment record
export async function restorePaymentAction(input: PaymentOrNoInput) {
  const validation = paymentOrNoSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await assertAdminOrSuperadmin()
    await requireRight('PAY_DEL')
    await restorePayment(validation.data.orNo)
    revalidatePaymentRoutes()
    return {
      success: true,
      message: `Official receipt ${validation.data.orNo} restored.`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to restore payment',
    }
  }
}

export async function getSaleBalanceAction(transNo: string) {
  try {
    const balance = await getSaleBalance(transNo)
    return { success: true, data: balance }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to fetch sale balance',
    }
  }
}
