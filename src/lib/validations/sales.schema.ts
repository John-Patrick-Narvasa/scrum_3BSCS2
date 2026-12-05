// ==========================================
// SALES SCHEMA VALIDATION
// ==========================================
import { z } from 'zod'

export const salesStatusFilterEnum = z.enum(['Active', 'Inactive', 'All'], {
  message: 'Status filter must be Active, Inactive, or All',
})

export const salesQuerySchema = z.object({
  q: z.string().trim().optional(),
  custNo: z.string().trim().optional(),
  dateFrom: z.string().trim().optional(),
  dateTo: z.string().trim().optional(),
  status: salesStatusFilterEnum.default('All'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(100),
})

// Transaction Header Schema (salesDate, custNo, empNo)
export const transactionHeaderSchema = z.object({
  salesDate: z.string().trim().min(1, 'Sales date is required'),
  custNo: z.string().trim().min(1, 'Customer is required'),
  empNo: z.string().trim().min(1, 'Salesperson (employee) is required'),
})

// Transaction Line Detail Schema (prodCode, quantity)
export const transactionLineDetailSchema = z.object({
  prodCode: z.string().trim().min(1, 'Product is required'),
  quantity: z.coerce
    .number({ message: 'Quantity must be a valid number' })
    .int('Quantity must be a whole number')
    .positive('Quantity must be greater than 0')
    .max(100000, 'Quantity exceeds maximum limit'),
})

// Create Sale Schema (header: Transaction Header Schema, lines: array of Line Detail Schema)
export const createSaleSchema = z
  .object({
    header: transactionHeaderSchema,
    lines: z
      .array(transactionLineDetailSchema)
      .min(1, 'At least one product line item is required'),
  })
  .refine(
    (data) => {
      const codes = data.lines.map((l) => l.prodCode)
      return new Set(codes).size === codes.length
    },
    {
      message: 'Duplicate products in line items are not allowed; combine quantities instead.',
      path: ['lines'],
    }
  )

// Update Sale Header Schema (transNo, salesDate, custNo, empNo)
export const updateSaleHeaderSchema = z.object({
  transNo: z.string().trim().min(1, 'Transaction number is required'),
  salesDate: z.string().trim().min(1, 'Sales date is required'),
  custNo: z.string().trim().min(1, 'Customer is required'),
  empNo: z.string().trim().min(1, 'Employee is required'),
})

export const saleTransNoSchema = z.object({
  transNo: z.string().trim().min(1, 'Transaction number is required'),
})

// Soft Delete / Restore Sale Schema (transNo)





// Add Sale Line Schema (transNo, prodCode, quantity)
export const addSaleLineSchema = z.object({
  transNo: z.string().trim().min(1, 'Transaction number is required'),
  prodCode: z.string().trim().min(1, 'Product code is required'),
  quantity: z.coerce
    .number({ message: 'Quantity must be a valid number' })
    .int('Quantity must be a whole number')
    .positive('Quantity must be greater than 0'),
})

// Update Sale Line Schema (transNo, prodCode, quantity)
export const updateSaleLineSchema = z.object({
  transNo: z.string().trim().min(1, 'Transaction number is required'),
  prodCode: z.string().trim().min(1, 'Product code is required'),
  quantity: z.coerce
    .number({ message: 'Quantity must be a valid number' })
    .int('Quantity must be a whole number')
    .positive('Quantity must be greater than 0'),
})

export const saleLineKeySchema = z.object({
  transNo: z.string().trim().min(1, 'Transaction number is required'),
  prodCode: z.string().trim().min(1, 'Product code is required'),
})

// Soft Delete Sale Line Schema (transNo, prodCode)


// Restore Sale Line Schema (transNo, prodCode)



// ==========================================
// INFERRED TYPES
// ==========================================

export type SalesQueryInput = z.infer<typeof salesQuerySchema>
export type TransactionHeaderInput = z.infer<typeof transactionHeaderSchema>
export type TransactionLineDetailInput = z.infer<typeof transactionLineDetailSchema>
export type CreateSaleInput = z.infer<typeof createSaleSchema>
export type UpdateSaleHeaderInput = z.infer<typeof updateSaleHeaderSchema>
export type SaleTransNoInput = z.infer<typeof saleTransNoSchema>

export type AddSaleLineInput = z.infer<typeof addSaleLineSchema>
export type UpdateSaleLineInput = z.infer<typeof updateSaleLineSchema>
export type SaleLineKeyInput = z.infer<typeof saleLineKeySchema>