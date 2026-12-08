// ==========================================
// CUSTOMER ACTIONS
// ==========================================
// import customer schema validation rules
'use server'

import { revalidatePath } from 'next/cache'
import {
  createCustomerSchema,
  updateCustomerSchema,
  customerNoSchema,
  CreateCustomerInput,
  UpdateCustomerInput,
  CustomerNoInput,
} from '../../lib/validations/customer.schema'
import {
  createCustomer,
  updateCustomer,
  softDeleteCustomer,
  restoreCustomer,
} from '../../lib/services/customer.service'
import { getCurrentAuthUserContext, requireRight } from '../../lib/services/auth.service'

// CUSTOMER CRUD ACTIONS
// createCustomerAction - require CUST_ADD right; insert new customer record
export async function createCustomerAction(input: CreateCustomerInput) {
  const validation = createCustomerSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('CUST_ADD')
    const data = await createCustomer(validation.data)
    revalidatePath('/dashboard/customer')
    return { success: true, data, message: `Customer ${data.custno} created.` }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create customer',
    }
  }
}

// updateCustomerAction - require CUST_EDIT right; update customer details
export async function updateCustomerAction(input: UpdateCustomerInput) {
  const validation = updateCustomerSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('CUST_EDIT')
    const data = await updateCustomer(validation.data)
    revalidatePath('/dashboard/customer')
    return { success: true, data, message: `Customer ${data.custno} updated.` }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update customer',
    }
  }
}

// deleteCustomerAction - require CUST_DEL right; soft-delete customer (is_deleted = true)
export async function deleteCustomerAction(input: CustomerNoInput) {
  const validation = customerNoSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('CUST_DEL')
    await softDeleteCustomer(validation.data.custNo)
    revalidatePath('/dashboard/customer')
    return { success: true, message: `Customer ${validation.data.custNo} deactivated.` }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete customer',
    }
  }
}

// restoreCustomerAction - require Admin/Superadmin role & CUST_DEL right; restore soft-deleted customer
export async function restoreCustomerAction(input: CustomerNoInput) {
  const validation = customerNoSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    const ctx = await getCurrentAuthUserContext()
    const role = ctx?.profile?.role
    if (role !== 'admin' && role !== 'superadmin') {
      return { success: false, error: 'Only Admin or Superadmin can restore customers.' }
    }
    await requireRight('CUST_DEL')

    await restoreCustomer(validation.data.custNo)
    revalidatePath('/dashboard/customer')
    return { success: true, message: `Customer ${validation.data.custNo} restored.` }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to restore customer',
    }
  }
}
