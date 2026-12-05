// ==========================================
// PAYMENT SCHEMA VALIDATION
// ==========================================
import { z } from 'zod'


export const payModeEnum = z.enum(['CASH', 'CREDIT', 'CHECK'], {
  message: 'Payment mode must be CASH, CREDIT, or CHECK',
})

export const paymentStatusFilterEnum = z.enum(['Active', 'Inactive', 'All'], {
  message: 'Status filter must be Active, Inactive, or All',
})

// Payment Filter/Query Schema (transNo?, custNo?, dateFrom?, dateTo?, page, limit)
export const paymentQuerySchema = z.object({
  transNo: z.string().trim().optional(),
  custNo: z.string().trim().optional(),
  dateFrom: z.string().trim().optional(),
  dateTo: z.string().trim().optional(),
  status: paymentStatusFilterEnum.default('All'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
})

// Record Payment Schema (transNo, payDate, amount, payMode: CASH | CREDIT | CHECK, chkNo?)
const optionalCheckNo = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((val) => (!val || val === '' ? null : val))

export const recordPaymentSchema = z.object({
  transNo: z.string().trim().min(1, 'Sales transaction number is required'),
  payDate: z.string().trim().min(1, 'Payment date is required'),
  amount: z.coerce
    .number({ message: 'Payment amount must be a valid number' })
    .positive('Payment amount must be greater than 0')
    .max(99999999.99, 'Payment amount exceeds maximum allowed value'),
  payMode: payModeEnum.default('CASH'),
})

// Update Payment Schema (orNo, payDate, amount, payMode, chkNo?)
export const updatePaymentSchema = z.object({
  orNo: z.string().trim().min(1, 'Official receipt (OR) number is required'),
  payDate: z.string().trim().min(1, 'Payment date is required'),
  amount: z.coerce
    .number({ message: 'Payment amount must be a valid number' })
    .positive('Payment amount must be greater than 0')
    .max(99999999.99, 'Payment amount exceeds maximum allowed value'),
})

export const paymentOrNoSchema = z.object({
  orNo: z.string().trim().min(1, 'Official receipt (OR) number is required'),
})

// Soft Delete Payment Schema (orNo)


// Restore Payment Schema (orNo)




export type PayMode = z.infer<typeof payModeEnum>
export type PaymentQueryInput = z.infer<typeof paymentQuerySchema>
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>
export type UpdatePaymentInput = z.infer<typeof updatePaymentSchema>
export type PaymentOrNoInput = z.infer<typeof paymentOrNoSchema>
