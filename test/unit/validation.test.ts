import { describe, it, expect } from 'vitest'
import {
  loginSchema,
  registerSchema,
  setPasswordSchema,
} from '@/lib/validations/auth.schema'
import {
  approveUserSchema,
  setUserRoleSchema,
  setUserRightsSchema,
  auditLogQuerySchema,
} from '@/lib/validations/admin.schema'
import {
  createCustomerSchema,
  updateCustomerSchema,
  customerQuerySchema,
} from '@/lib/validations/customer.schema'
import {
  createDepartmentSchema,
  createJobSchema,
  createEmployeeSchema,
  createJobHistorySchema,
  jobHistoryKeySchema,
} from '@/lib/validations/hr.schema'
import {
  createProductSchema,
  addPriceSchema,
  priceHistoryKeySchema,
  getEffectivePriceAsOfSchema,
} from '@/lib/validations/prod.schema'
import {
  createSaleSchema,
  addSaleLineSchema,
  updateSaleLineSchema,
  saleLineKeySchema,
} from '@/lib/validations/sales.schema'
import {
  recordPaymentSchema,
  updatePaymentSchema,
  paymentQuerySchema,
} from '@/lib/validations/payment.schema'
import {
  dateRangeTopNFilterSchema,
  employeeHistoryReportQuerySchema,
} from '@/lib/validations/reports.schema'

describe('Subsystem 1: Auth & Admin Validation Schemas', () => {
  it('validates normal login and registration payloads with genuine domains', () => {
    expect(loginSchema.safeParse({ email: 'admin@hope.com', password: 'Password123!' }).success).toBe(true)
    expect(
      registerSchema.safeParse({
        email: 'newuser@gmail.com',
        password: 'Password123!',
        firstname: 'John',
        lastname: 'Narvasa',
      }).success
    ).toBe(true)
    expect(
      registerSchema.safeParse({
        email: 'student@neu.edu.ph',
        password: 'Password123!',
        firstname: 'Jane',
        lastname: 'Doe',
      }).success
    ).toBe(true)
  })

  it('rejects fake/unverified domains (@hope.com, @anything) and malformed emails', () => {
    expect(
      registerSchema.safeParse({
        email: 'fakeuser@hope.com',
        password: 'Password123!',
      }).success
    ).toBe(false)
    expect(
      registerSchema.safeParse({
        email: 'fakeuser@anything',
        password: 'Password123!',
      }).success
    ).toBe(false)
    expect(loginSchema.safeParse({ email: 'not-an-email', password: '' }).success).toBe(false)
    const mismatch = setPasswordSchema.safeParse({
      password: 'NewPassword123!',
      confirmPassword: 'DifferentPassword123!',
    })
    expect(mismatch.success).toBe(false)
  })

  it('validates admin role/rights payloads and rejects invalid UUIDs or roles', () => {
    const validUuid = '123e4567-e89b-12d3-a456-426614174000'
    expect(approveUserSchema.safeParse({ userId: validUuid }).success).toBe(true)
    expect(setUserRoleSchema.safeParse({ userId: validUuid, role: 'admin' }).success).toBe(true)
    expect(setUserRoleSchema.safeParse({ userId: validUuid, role: 'owner' }).success).toBe(false)
    expect(setUserRightsSchema.safeParse({ userId: 'bad-uuid', rights: ['CUST_ADD'] }).success).toBe(false)
  })

  it('clamps audit log query limits within 1..100', () => {
    expect(auditLogQuerySchema.parse({ limit: '50' }).limit).toBe(50)
    expect(auditLogQuerySchema.safeParse({ limit: 500 }).success).toBe(false)
  })
})

describe('Subsystem 2: Customer Validation Schemas', () => {
  it('accepts valid customer creation and uppercases/trims fields cleanly', () => {
    const res = createCustomerSchema.safeParse({
      custName: '  Acme Trading Corp  ',
      address: 'Quezon City',
      payTerms: '30 DAYS',
    })
    expect(res.success).toBe(true)
    if (res.success) expect(res.data.custName).toBe('Acme Trading Corp')
  })

  it('rejects blank customer name and missing custNo on update', () => {
    expect(createCustomerSchema.safeParse({ custName: '   ' }).success).toBe(false)
    expect(updateCustomerSchema.safeParse({ custNo: '', custName: 'Acme' }).success).toBe(false)
    expect(
      createCustomerSchema.safeParse({
        custName: 'Acme Corp',
        address: 'Cebu',
        payTerms: 'COD',
      }).success
    ).toBe(true)
    expect(
      createCustomerSchema.safeParse({
        custName: 'Acme Corp',
        address: 'A'.repeat(51),
        payTerms: 'COD',
      }).success
    ).toBe(false)
  })

  it('applies default pagination and status filters on customerQuerySchema', () => {
    const parsed = customerQuerySchema.parse({})
    expect(parsed.status).toBe('All')
    expect(parsed.page).toBe(1)
    expect(parsed.limit).toBe(25)
  })
})

describe('Subsystem 3: HR Validation Schemas', () => {
  it('normalizes department and job codes to uppercase and enforces DB column limits', () => {
    const dept = createDepartmentSchema.parse({ deptCode: 'it', deptName: 'Information Tech' })
    const job = createJobSchema.parse({ jobCode: 'dev', jobDesc: 'Software Developer' })
    expect(dept.deptCode).toBe('IT')
    expect(job.jobCode).toBe('DEV')

    expect(() =>
      createDepartmentSchema.parse({ deptCode: 'IT-01', deptName: 'Information Tech' })
    ).toThrow()
    expect(() =>
      createJobSchema.parse({ jobCode: 'DEV-SR', jobDesc: 'Senior Software Developer' })
    ).toThrow()
  })

  it('converts blank optional sepDate to null and rejects sepDate < hireDate', () => {
    const activeEmp = createEmployeeSchema.parse({
      firstName: 'Ivan',
      lastName: 'Abduhadi',
      gender: 'M',
      birthDate: '2000-05-10',
      hireDate: '2025-01-15',
      sepDate: '',
    })
    expect(activeEmp.sepDate).toBeNull()

    const invalidDates = createEmployeeSchema.safeParse({
      firstName: 'Ivan',
      lastName: 'Abduhadi',
      gender: 'M',
      birthDate: '2000-05-10',
      hireDate: '2025-06-01',
      sepDate: '2025-05-01', // Earlier than hireDate
    })
    expect(invalidDates.success).toBe(false)
  })

  it('validates composite job history key and non-negative salary', () => {
    expect(
      createJobHistorySchema.safeParse({
        empNo: 'E0001',
        jobCode: 'DEV',
        deptCode: 'IT',
        effDate: '2026-01-01',
        salary: 45000,
      }).success
    ).toBe(true)

    expect(
      createJobHistorySchema.safeParse({
        empNo: 'E0001',
        jobCode: 'DEV',
        deptCode: 'IT',
        effDate: '2026-01-01',
        salary: -100,
      }).success
    ).toBe(false)

    expect(
      jobHistoryKeySchema.safeParse({ empNo: 'E0001', jobCode: 'DEV', effDate: '' }).success
    ).toBe(false)
  })
})

describe('Subsystem 4: Product & Pricing Validation Schemas', () => {
  it('validates product creation with optional prefix and price history entries', () => {
    const prod = createProductSchema.parse({
      prefix: 'hw',
      description: 'Mechanical Keyboard',
      unit: 'PCS',
    })
    expect(prod.prefix).toBe('HW')

    expect(
      addPriceSchema.safeParse({
        prodCode: 'HW0001',
        effDate: '2026-02-01',
        unitPrice: 2499.5,
      }).success
    ).toBe(true)

    expect(
      createProductSchema.safeParse({
        prefix: 'hw',
        description: 'Mechanical Keyboard',
        unit: 'pc',
        initPrice: 1200,
        effDate: '2026-04-01',
      }).success
    ).toBe(true)

    expect(
      createProductSchema.safeParse({
        prefix: 'hw',
        description: 'Mechanical Keyboard',
        unit: 'pc',
        initPrice: 0,
      }).success
    ).toBe(false)
  })

  it('rejects zero or negative unitPrice and missing composite key parts', () => {
    expect(
      addPriceSchema.safeParse({ prodCode: 'HW0001', effDate: '2026-02-01', unitPrice: 0 }).success
    ).toBe(false)
    expect(priceHistoryKeySchema.safeParse({ prodCode: 'HW0001', effDate: '' }).success).toBe(false)
    expect(getEffectivePriceAsOfSchema.safeParse({ prodCode: '', asOfDate: '2026-02-01' }).success).toBe(false)
  })
})

describe('Subsystem 5: Sales & Line Items Validation Schemas', () => {
  it('accepts valid multi-line sales order and rejects duplicate prodCodes in the same order', () => {
    const validSale = createSaleSchema.safeParse({
      header: { salesDate: '2026-03-10', custNo: 'C0001', empNo: 'E0001' },
      lines: [
        { prodCode: 'P0001', quantity: 2 },
        { prodCode: 'P0002', quantity: 5 },
      ],
    })
    expect(validSale.success).toBe(true)

    const duplicateLines = createSaleSchema.safeParse({
      header: { salesDate: '2026-03-10', custNo: 'C0001', empNo: 'E0001' },
      lines: [
        { prodCode: 'P0001', quantity: 2 },
        { prodCode: 'P0001', quantity: 3 },
      ],
    })
    expect(duplicateLines.success).toBe(false)
  })

  it('rejects empty line arrays, fractional quantities, and zero quantities', () => {
    expect(
      createSaleSchema.safeParse({
        header: { salesDate: '2026-03-10', custNo: 'C0001', empNo: 'E0001' },
        lines: [],
      }).success
    ).toBe(false)

    expect(
      addSaleLineSchema.safeParse({ transNo: 'TR0001', prodCode: 'P0001', quantity: 1.5 }).success
    ).toBe(false)

    expect(
      updateSaleLineSchema.safeParse({ transNo: 'TR0001', prodCode: 'P0001', quantity: 0 }).success
    ).toBe(false)

    expect(saleLineKeySchema.safeParse({ transNo: 'TR0001', prodCode: '' }).success).toBe(false)
  })
})

describe('Subsystem 6: Payments Validation Schemas', () => {
  it('validates positive payment amounts and default payMode', () => {
    const parsed = recordPaymentSchema.parse({
      transNo: 'TR0001',
      payDate: '2026-03-15',
      amount: '1500.75',
    })
    expect(parsed.amount).toBe(1500.75)
    expect(parsed.payMode).toBe('CASH')
  })

  it('rejects zero/negative payment amounts, invalid payMode, and invalid status filters', () => {
    expect(
      recordPaymentSchema.safeParse({
        transNo: 'TR0001',
        payDate: '2026-03-15',
        amount: -50,
        payMode: 'CASH',
      }).success
    ).toBe(false)

    expect(
      recordPaymentSchema.safeParse({
        transNo: 'TR0001',
        payDate: '2026-03-15',
        amount: 500,
        payMode: 'CRYPTO',
      }).success
    ).toBe(false)

    expect(
      updatePaymentSchema.safeParse({ orNo: 'OR0001', payDate: '2026-03-15', amount: 0 }).success
    ).toBe(false)

    expect(paymentQuerySchema.safeParse({ status: 'Deleted' }).success).toBe(false)
  })
})

describe('Subsystem 7: Reports Validation Schemas', () => {
  it('validates date range + topN filters and rejects inverted date windows', () => {
    const valid = dateRangeTopNFilterSchema.parse({
      dateFrom: '2026-01-01',
      dateTo: '2026-12-31',
      topN: '5',
    })
    expect(valid.topN).toBe(5)

    const inverted = dateRangeTopNFilterSchema.safeParse({
      dateFrom: '2026-12-31',
      dateTo: '2026-01-01',
      topN: 10,
    })
    expect(inverted.success).toBe(false)
  })

  it('requires non-empty empNo for employee job history report', () => {
    expect(employeeHistoryReportQuerySchema.safeParse({ empNo: 'E0001' }).success).toBe(true)
    expect(employeeHistoryReportQuerySchema.safeParse({ empNo: '   ' }).success).toBe(false)
  })
})