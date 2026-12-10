// ==========================================
// PRODUCT SCHEMA VALIDATION
// ==========================================
import { z } from 'zod'


export const productUnitEnum = z.enum(['pc', 'ea', 'mtr', 'pkg', 'ltr'], {
  message: 'Unit must be pc, ea, mtr, pkg, or ltr',
})

export const productStatusFilterEnum = z.enum(['Active', 'Inactive', 'All'], {
  message: 'Status filter must be Active, Inactive, or All',
})

export const prodQuerySchema = z.object({
  q: z.string().trim().optional(),
  status: productStatusFilterEnum.default('All'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(25),
})

export const priceHistoryQuerySchema = z.object({
  prodCode: z.string().trim().optional(),
  status: productStatusFilterEnum.default('All'),
})

// Create Product Schema (requires 2-3 letter prefix; server generates 000 or max+1 suffix)
export const createProductSchema = z.object({
  prefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2,3}$/, 'Prefix must be 2 to 3 letters (e.g. AD, HW, PR)'),
  description: z
    .string()
    .trim()
    .min(2, 'Description must be at least 2 characters')
    .max(30, 'Description must not exceed 30 characters'),
  unit: z.preprocess((val) => {
    if (typeof val === 'string') {
      const lower = val.toLowerCase()
      if (lower === 'pcs') return 'pc'
      return lower
    }
    return val
  }, productUnitEnum),
  initPrice: z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? undefined : val),
    z.coerce
      .number({ message: 'Initial price must be a valid number' })
      .positive('Initial price must be greater than 0')
      .max(99999999.99, 'Initial price exceeds maximum allowed value')
      .optional()
  ),
  effDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Effective date must be YYYY-MM-DD')
    .optional(),
})

// Update Product Schema (prodCode, description, unit)
export const updateProductSchema = z.object({
  prodCode: z.string().trim().min(1, 'Product code is required'),
  description: z
    .string()
    .trim()
    .min(2, 'Description must be at least 2 characters')
    .max(100, 'Description must not exceed 100 characters'),
  unit: productUnitEnum,
})

export const productCodeSchema = z.object({
  prodCode: z.string().trim().min(1, 'Product code is required'),
})

// Soft Delete Product Schema (prodCode)


// Restore Product Schema (prodCode)



// PRICE HISTORY SCHEMA
// Add Price Schema (prodCode, effDate, unitPrice)
export const addPriceSchema = z.object({
  prodCode: z.string().trim().min(1, 'Product code is required'),
  effDate: z.string().trim().min(1, 'Effective date is required'),
  unitPrice: z.coerce
    .number({ message: 'Unit price must be a valid number' })
    .positive('Unit price must be greater than 0')
    .max(99999999.99, 'Unit price exceeds maximum allowed value'),
})

// Update Price Schema (prodCode, effDate, unitPrice)
export const updatePriceSchema = z.object({
  prodCode: z.string().trim().min(1, 'Product code is required'),
  effDate: z.string().trim().min(1, 'Effective date is required'),
  unitPrice: z.coerce
    .number({ message: 'Unit price must be a valid number' })
    .positive('Unit price must be greater than 0')
    .max(99999999.99, 'Unit price exceeds maximum allowed value'),
})

export const priceHistoryKeySchema = z.object({
  prodCode: z.string().trim().min(1, 'Product code is required'),
  effDate: z.string().trim().min(1, 'Effective date is required'),
})


// Soft Delete Price Schema (prodCode, effDate)


// Restore Price Schema (prodCode, effDate)


// Get Effective Price As Of Date Schema (prodCode, asOfDate)
export const getEffectivePriceAsOfSchema = z.object({
  prodCode: z.string().trim().min(1, 'Product code is required'),
  asOfDate: z.string().trim().min(1, 'Target date is required'),
})

// ==========================================
// INFERRED TYPES
// ==========================================

export type ProductUnit = z.infer<typeof productUnitEnum>
export type ProdQueryInput = z.infer<typeof prodQuerySchema>
export type PriceHistoryQueryInput = z.infer<typeof priceHistoryQuerySchema>

export type CreateProductInput = z.infer<typeof createProductSchema>
export type UpdateProductInput = z.infer<typeof updateProductSchema>
export type ProductCodeInput = z.infer<typeof productCodeSchema>

export type AddPriceInput = z.infer<typeof addPriceSchema>
export type UpdatePriceInput = z.infer<typeof updatePriceSchema>
export type PriceHistoryKeyInput = z.infer<typeof priceHistoryKeySchema>
export type GetEffectivePriceAsOfInput = z.infer<typeof getEffectivePriceAsOfSchema>