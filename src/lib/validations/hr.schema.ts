// ==========================================
// HUMAN RESOURCES SCHEMA VALIDATION
// ==========================================
import { z } from 'zod'

export const hrStatusFilterEnum = z.enum(['Active', 'Inactive', 'All'], {
  message: 'Status filter must be Active, Inactive, or All',
})

export const hrListQuerySchema = z.object({
  q: z.string().trim().optional(),
  status: hrStatusFilterEnum.default('All'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(25),
})

// DEPARTMENT SCHEMA
// Create Department Schema (deptCode, deptName) - mirrors 001_schema.sql VARCHAR(3)/VARCHAR(20)
export const createDepartmentSchema = z.object({
  deptCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, 'Department code must be at least 2 characters')
    .max(3, 'Department code must not exceed 3 characters'),
  deptName: z
    .string()
    .trim()
    .min(2, 'Department name must be at least 2 characters')
    .max(20, 'Department name must not exceed 20 characters'),
})

// Update Department Schema (deptCode, deptName)
export const updateDepartmentSchema = z.object({
  deptCode: z.string().trim().min(1, 'Department code is required'),
  deptName: z
    .string()
    .trim()
    .min(2, 'Department name must be at least 2 characters')
    .max(20, 'Department name must not exceed 20 characters'),
})

export const departmentCodeSchema = z.object({
  deptCode: z.string().trim().min(1, 'Department code is required'),
})

// Soft Delete / Restore Department Schema (deptCode)



// JOB TITLE SCHEMA
// Create Job Schema (jobCode, jobDesc) - mirrors 001_schema.sql VARCHAR(4)/VARCHAR(20)
export const createJobSchema = z.object({
  jobCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, 'Job code must be at least 2 characters')
    .max(4, 'Job code must not exceed 4 characters'),
  jobDesc: z
    .string()
    .trim()
    .min(2, 'Job description must be at least 2 characters')
    .max(20, 'Job description must not exceed 20 characters'),
})

// Update Job Schema (jobCode, jobDesc)
export const updateJobSchema = z.object({
  jobCode: z.string().trim().min(1, 'Job code is required'),
  jobDesc: z
    .string()
    .trim()
    .min(2, 'Job description must be at least 2 characters')
    .max(20, 'Job description must not exceed 20 characters'),
})

export const jobCodeSchema = z.object({
  jobCode: z.string().trim().min(1, 'Job code is required'),
})

// Soft Delete / Restore Job Schema (jobCode)


// EMPLOYEE SCHEMA
const optionalDateString = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((val) => (!val || val === '' ? null : val))

const employeeBaseFields = {
  lastName: z
    .string()
    .trim()
    .min(1, 'Last name is required')
    .max(15, 'Last name must not exceed 15 characters'),
  firstName: z
    .string()
    .trim()
    .min(1, 'First name is required')
    .max(15, 'First name must not exceed 15 characters'),
  gender: z.enum(['M', 'F'], {
    message: 'Gender must be M or F',
  }),
  birthDate: z.string().trim().min(1, 'Birth date is required'),
  hireDate: z.string().trim().min(1, 'Hire date is required'),
  sepDate: optionalDateString,
}

function isAtLeast18(birthDateStr: string, hireDateStr: string): boolean {
  const birth = new Date(birthDateStr)
  const hire = new Date(hireDateStr)
  if (isNaN(birth.getTime()) || isNaN(hire.getTime())) return false
  const minHire = new Date(birth)
  minHire.setFullYear(minHire.getFullYear() + 18)
  return hire >= minHire
}

// Create Employee Schema (lastName, firstName, gender, birthDate, hireDate, sepDate?)
export const createEmployeeSchema = z
  .object(employeeBaseFields)
  .refine((data) => isAtLeast18(data.birthDate, data.hireDate), {
    message: 'Employee must be at least 18 years old relative to hire date',
    path: ['birthDate'],
  })
  .refine((data) => !data.sepDate || data.sepDate >= data.hireDate, {
    message: 'Separation date cannot precede hire date',
    path: ['sepDate'],
  })

// Update Employee Schema (empNo, lastName, firstName, gender, birthDate, hireDate, sepDate?)
export const updateEmployeeSchema = z
  .object({
    empNo: z.string().trim().min(1, 'Employee number is required'),
    ...employeeBaseFields,
  })
  .refine((data) => isAtLeast18(data.birthDate, data.hireDate), {
    message: 'Employee must be at least 18 years old relative to hire date',
    path: ['birthDate'],
  })
  .refine((data) => !data.sepDate || data.sepDate >= data.hireDate, {
    message: 'Separation date cannot precede hire date',
    path: ['sepDate'],
  })


export const employeeNoSchema = z.object({
  empNo: z.string().trim().min(1, 'Employee number is required'),
})

// Soft Delete / Restore Employee Schema (empNo)

// JOB HISTORY SCHEMA
// Add Job History Schema (empNo, jobCode, deptCode, effDate, salary)
export const addJobHistorySchema = z.object({
  empNo: z.string().trim().min(1, 'Employee is required'),
  jobCode: z.string().trim().min(1, 'Job title is required'),
  deptCode: z.string().trim().min(1, 'Department is required'),
  effDate: z.string().trim().min(1, 'Effective date is required'),
  salary: z.coerce
    .number({ message: 'Salary must be a valid number' })
    .positive('Salary must be greater than 0')
    .max(99999999.99, 'Salary exceeds maximum allowed value'),
})

export const createJobHistorySchema = addJobHistorySchema

// Update Job History Schema (empNo, jobCode, effDate, salary, deptCode)
export const updateJobHistorySchema = z.object({
  empNo: z.string().trim().min(1, 'Employee number is required'),
  jobCode: z.string().trim().min(1, 'Job code is required'),
  effDate: z.string().trim().min(1, 'Effective date is required'),
  deptCode: z.string().trim().min(1, 'Department is required'),
  salary: z.coerce
    .number({ message: 'Salary must be a valid number' })
    .positive('Salary must be greater than 0')
    .max(99999999.99, 'Salary exceeds maximum allowed value'),
})

export const jobHistoryKeySchema = z.object({
  empNo: z.string().trim().min(1, 'Employee number is required'),
  jobCode: z.string().trim().min(1, 'Job code is required'),
  effDate: z.string().trim().min(1, 'Effective date is required'),
})

export const jobHistoryQuerySchema = hrListQuerySchema.extend({
  empNo: z.string().trim().optional(),
})

// Soft Delete / Restore Job History Schema (empNo, jobCode, effDate)


// ==========================================
// INFERRED TYPES
// ==========================================

export type HrListQueryInput = z.infer<typeof hrListQuerySchema>
export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>
export type UpdateDepartmentInput = z.infer<typeof updateDepartmentSchema>
export type DepartmentCodeInput = z.infer<typeof departmentCodeSchema>

export type CreateJobInput = z.infer<typeof createJobSchema>
export type UpdateJobInput = z.infer<typeof updateJobSchema>
export type JobCodeInput = z.infer<typeof jobCodeSchema>

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>
export type EmployeeNoInput = z.infer<typeof employeeNoSchema>

export type AddJobHistoryInput = z.infer<typeof addJobHistorySchema>
export type UpdateJobHistoryInput = z.infer<typeof updateJobHistorySchema>
export type JobHistoryKeyInput = z.infer<typeof jobHistoryKeySchema>
export type JobHistoryQueryInput = z.infer<typeof jobHistoryQuerySchema>