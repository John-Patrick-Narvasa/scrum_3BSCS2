// ==========================================
// CUSTOMER SCHEMA VALIDATION
// ========================================== 
import { z } from 'zod'

// Create Customer Schema (custName, address, payTerms: COD | 30D | 45D)
export const payTerms = z.preprocess((val) => {
  if (typeof val === 'string') {
    const clean = val.trim().toUpperCase()
    if (clean === '30 DAYS' || clean === '30DAYS') return '30D'
    if (clean === '45 DAYS' || clean === '45DAYS') return '45D'
    return clean
  }
  return val
}, z.enum(['COD', '30D', '45D'], {
  message: 'Payment terms must be COD, 30D, or 45D',
}))

export const createCustomerSchema = z.object({
  custName: z
    .string()
    .trim()
    .min(2, 'Customer name must be at least 2 characters')
    .max(100, 'Customer name cannot exceed 100 characters'),
  address: z
    .string()
    .trim()
    .min(2, 'Address must be at least 2 characters')
    .max(50, 'Combined address cannot exceed 50 characters'),
  payTerms: payTerms,
})

// Update Customer Schema (custNo, custName, address, payTerms)
export const updateCustomerSchema = z.object({
  custNo: z.string().trim().min(1, 'Customer number is required'),
  custName: z
    .string()
    .trim()
    .min(2, 'Customer name must be at least 2 characters')
    .max(100, 'Customer name cannot exceed 100 characters'),
  address: z
    .string()
    .trim()
    .min(2, 'Address must be at least 2 characters')
    .max(50, 'Combined address cannot exceed 50 characters'),
  payTerms: payTerms,
})

// Customer Query/Filter Schema (q, status: Active | Inactive | All, page, limit)
export const customerNoSchema = z.object({
  custNo: z.string().trim().min(1, 'Customer number is required'),
})

export const customerQuerySchema = z.object({
  q: z.string().trim().optional(),
  status: z.enum(['Active', 'Inactive', 'All']).default('All'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(25),
})

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>
export type CustomerNoInput = z.infer<typeof customerNoSchema>
export type CustomerQueryInput = z.infer<typeof customerQuerySchema>
