// admin.schema.ts
import { z } from 'zod'

export const uuidString = z
  .string()
  .trim()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    'Invalid user ID format'
  )

// Approve User Schema (userId, role default 'user')
export const approveUserSchema = z.object({
  userId: uuidString,
  role: z.enum(['superadmin', 'admin', 'user']).default('user'),
})

// Set User Block Status Schema (userId, isBlocked: boolean, reason?: string)
export const setUserBlockStatusSchema = z.object({
  userId: uuidString,
  isBlocked: z.boolean(),
  reason: z.string().trim().max(500).optional(),
})


// Set User Role Schema (userId, role: Superadmin | Admin | User)
export const setUserRoleSchema = z.object({
  userId: uuidString,
  role: z.enum(['superadmin', 'admin', 'user'], {
    message: 'Role must be superadmin, admin, or user',
  }),
})

// Set User Rights Schema (userId, modules: string[], rights: string[])
export const setUserRightsSchema = z.object({
  userId: uuidString,
  modules: z.array(z.string()),
  rights: z.array(z.string().trim().min(1)),
})

// Audit Log Query Schema (table?, action?, executedBy?, dateFrom?, dateTo?, cursor, limit)
export const auditLogQuerySchema = z.object({
  table: z.string().optional(),
  action: z.enum(['ADD', 'EDIT', 'INSERT', 'UPDATE', 'DELETE', 'RESTORE']).optional(),
  executedBy: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(25),
})

export const applyUserPresetSchema = z.object({
  userId: uuidString,
  presetKey: z.enum([
    'USER',
    'HR_ADMIN',
    'CUST_ADMIN',
    'PROD_ADMIN',
    'SALES_ADMIN',
    'ADMIN',
    'SUPERADMIN',
  ]),
})


export type ApproveUserInput = z.infer<typeof approveUserSchema>
export type SetUserRoleInput = z.infer<typeof setUserRoleSchema>
export type SetUserRightsInput = z.infer<typeof setUserRightsSchema>
export type AuditLogQueryInput = z.infer<typeof auditLogQuerySchema>
export type ApplyUserPresetInput = z.infer<typeof applyUserPresetSchema>
export type SetUserBlockStatusInput = z.infer<typeof setUserBlockStatusSchema>