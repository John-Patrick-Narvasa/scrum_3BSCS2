// reports.schema.ts
import { z } from 'zod'

// ==========================================
// REPORT IDENTIFIER ENUM
// ==========================================

export const reportTypeEnum = z.enum(
  [
    'TOP_CUSTOMERS',
    'PRODUCT_MASTER',
    'TOP_PRODUCTS',
    'ACTIVE_EMPLOYEES',
    'ALL_EMPLOYEES',
    'EMPLOYEE_JOB_HISTORY',
    'TOP_SALES',
  ],
  {
    message: 'Invalid report type selected',
  }
)

// Date Range & TopN Filter Schema (dateFrom, dateTo, topN: number)
const optionalDate = z
  .string()
  .trim()
  .optional()
  .transform((val) => (!val || val === '' ? undefined : val))

export const dateRangeTopNFilterSchema = z
  .object({
    dateFrom: optionalDate,
    dateTo: optionalDate,
    topN: z.coerce
      .number({ message: 'Top N must be a valid number' })
      .int('Top N must be a whole number')
      .min(1, 'Top N must be at least 1')
      .max(100, 'Top N cannot exceed 100')
      .default(10),
  })
  .refine((data) => !data.dateFrom || !data.dateTo || data.dateFrom <= data.dateTo, {
    message: 'Start date (dateFrom) cannot be later than end date (dateTo)',
    path: ['dateTo'],
  })

// Employee History Report Query Schema (empNo)
export const employeeHistoryReportQuerySchema = z.object({
  empNo: z.string().trim().min(1, 'Employee number (empNo) is required'),
})

export type ReportType = z.infer<typeof reportTypeEnum>
export type DateRangeTopNFilterInput = z.infer<typeof dateRangeTopNFilterSchema>
export type EmployeeHistoryReportQueryInput = z.infer<typeof employeeHistoryReportQuerySchema>
