// ==========================================
// PRODUCT ACTIONS
// ==========================================
// import product & price history schema validation rules
'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentAuthUserContext, requireRight } from '@/lib/services/auth.service'
import {
  createProductSchema,
  updateProductSchema,
  productCodeSchema,
  addPriceSchema,
  updatePriceSchema,
  priceHistoryKeySchema,
  getEffectivePriceAsOfSchema,
  CreateProductInput,
  UpdateProductInput,
  ProductCodeInput,
  AddPriceInput,
  UpdatePriceInput,
  PriceHistoryKeyInput,
  GetEffectivePriceAsOfInput,
} from '@/lib/validations/prod.schema'
import {
  createProduct,
  updateProduct,
  softDeleteProduct,
  restoreProduct,
  addProductPrice,
  updateProductPrice,
  softDeleteProductPrice,
  restoreProductPrice,
  getPriceAsOfDate,
  getPriceHistory,
} from '@/lib/services/prod.service'

async function assertAdminOrSuperadmin() {
  const ctx = await getCurrentAuthUserContext()
  const role = ctx?.profile?.role
  if (role !== 'admin' && role !== 'superadmin') {
    throw new Error('Only Admin or Superadmin can restore soft-deleted product or price records.')
  }
}

function revalidateProductRoutes() {
  revalidatePath('/dashboard/product/catalog')
  revalidatePath('/dashboard/product/pricing')
  revalidatePath('/dashboard/sales/new-order')
}

// PRODUCT CATALOG MANAGEMENT
// createProductAction - require PROD_ADD right (and PRICE_ADD if initPrice provided); add new product item
export async function createProductAction(input: CreateProductInput) {
  const validation = createProductSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('PROD_ADD')
    if (validation.data.initPrice !== undefined) {
      await requireRight('PRICE_ADD')
    }
    const data = await createProduct(validation.data)
    revalidateProductRoutes()
    return { success: true, data, message: `Product ${data.prodcode} created.` }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create product',
    }
  }
}

// updateProductAction - require PROD_EDIT right; edit description or unit
export async function updateProductAction(input: UpdateProductInput) {
  const validation = updateProductSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('PROD_EDIT')
    const data = await updateProduct(validation.data)
    revalidateProductRoutes()
    return { success: true, data, message: `Product ${data.prodcode} updated.` }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update product',
    }
  }
}

// deleteProductAction - require PROD_DEL right; soft-delete product (checks for active price history)
export async function deleteProductAction(input: ProductCodeInput) {
  const validation = productCodeSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('PROD_DEL')
    await softDeleteProduct(validation.data.prodCode)
    revalidateProductRoutes()
    return { success: true, message: `Product ${validation.data.prodCode} deactivated.` }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete product',
    }
  }
}

// restoreProductAction - require Admin/Superadmin role & PROD_DEL right; restore soft-deleted product
export async function restoreProductAction(input: ProductCodeInput) {
  const validation = productCodeSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('PROD_DEL')
    await assertAdminOrSuperadmin()
    await restoreProduct(validation.data.prodCode)
    revalidateProductRoutes()
    return { success: true, message: `Product ${validation.data.prodCode} restored.` }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to restore product',
    }
  }
}


// PRICE HISTORY MANAGEMENT
// addPriceAction - require PRICE_ADD right; invoke add_price RPC to attach effective price
export async function addPriceAction(input: AddPriceInput) {
  const validation = addPriceSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('PRICE_ADD')
    await addProductPrice(validation.data)
    revalidateProductRoutes()
    return {
      success: true,
      message: `Price $${validation.data.unitPrice.toFixed(2)} added for ${validation.data.prodCode} effective ${validation.data.effDate}.`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to add product price',
    }
  }
}

// updatePriceAction - require PRICE_EDIT right; update price history entry
export async function updatePriceAction(input: UpdatePriceInput) {
  const validation = updatePriceSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('PRICE_EDIT')
    const data = await updateProductPrice(validation.data)
    revalidateProductRoutes()
    return {
      success: true,
      data,
      message: `Price updated for ${validation.data.prodCode} (${validation.data.effDate}).`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update product price',
    }
  }
}

// deletePriceAction - require PRICE_DEL right; soft-delete price history record
export async function deletePriceAction(input: PriceHistoryKeyInput) {
  const validation = priceHistoryKeySchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('PRICE_DEL')
    await softDeleteProductPrice(validation.data)
    revalidateProductRoutes()
    return {
      success: true,
      message: `Price entry (${validation.data.prodCode} @ ${validation.data.effDate}) deactivated.`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete price entry',
    }
  }
}

// restorePriceAction - require Admin/Superadmin role & PRICE_DEL right; restore price history row
export async function restorePriceAction(input: PriceHistoryKeyInput) {
  const validation = priceHistoryKeySchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('PRICE_DEL')
    await assertAdminOrSuperadmin()
    await restoreProductPrice(validation.data)
    revalidateProductRoutes()
    return {
      success: true,
      message: `Price entry (${validation.data.prodCode} @ ${validation.data.effDate}) restored.`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to restore price entry',
    }
  }
}


export async function getPriceAsOfDateAction(input: GetEffectivePriceAsOfInput) {
  const validation = getEffectivePriceAsOfSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    const unitPrice = await getPriceAsOfDate(validation.data)
    return { success: true, unitPrice }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to lookup effective price',
    }
  }
}

export async function getProductPriceHistoryAction(prodCode: string) {
  try {
    const res = await getPriceHistory({ prodCode, status: 'All' })
    return { success: true, prices: res.prices }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to load price history',
    }
  }
}

// Aliases for test suite and backward compatibility
export const addProductPriceAction = addPriceAction
export const deleteProductPriceAction = deletePriceAction
