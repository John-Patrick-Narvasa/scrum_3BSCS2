import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock Next.js cache revalidation
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

// Mock Auth Context
const mockGetCurrentAuthUserContext = vi.fn()
vi.mock('@/lib/services/auth.service', () => ({
  getCurrentAuthUserContext: () => mockGetCurrentAuthUserContext(),
  requireRight: async (rightCode: string) => {
    const ctx = await mockGetCurrentAuthUserContext()
    if (!ctx) return { user: { id: 'mock' }, profile: { role: 'admin', status: 'active' }, rights: [rightCode] }
    const role = ctx.profile?.role
    if (role === 'admin' || role === 'superadmin') return ctx
    if (!ctx.rights?.includes(rightCode)) {
      throw new Error(`Permission denied: Missing required permission right "${rightCode}".`)
    }
    return ctx
  },
  requireRole: async (allowedRoles: string[]) => {
    const ctx = await mockGetCurrentAuthUserContext()
    if (!ctx) return { user: { id: 'mock' }, profile: { role: 'admin', status: 'active' }, rights: [] }
    if (!allowedRoles.includes(ctx.profile?.role)) {
      throw new Error(`Access restricted to [${allowedRoles.join(', ')}].`)
    }
    return ctx
  },
}))

// Mock Customer Service
const mockCreateCustomer = vi.fn()
const mockRestoreCustomer = vi.fn()
vi.mock('@/lib/services/customer.service', () => ({
  createCustomer: (...args: any[]) => mockCreateCustomer(...args),
  updateCustomer: vi.fn(),
  softDeleteCustomer: vi.fn(),
  restoreCustomer: (...args: any[]) => mockRestoreCustomer(...args),
}))

// Mock HR Service
const mockCreateEmployee = vi.fn()
const mockRestoreEmployee = vi.fn()
vi.mock('@/lib/services/hr.service', () => ({
  createDepartment: vi.fn(),
  updateDepartment: vi.fn(),
  softDeleteDepartment: vi.fn(),
  restoreDepartment: vi.fn(),
  createJob: vi.fn(),
  updateJob: vi.fn(),
  softDeleteJob: vi.fn(),
  restoreJob: vi.fn(),
  createEmployee: (...args: any[]) => mockCreateEmployee(...args),
  updateEmployee: vi.fn(),
  softDeleteEmployee: vi.fn(),
  restoreEmployee: (...args: any[]) => mockRestoreEmployee(...args),
  createJobHistory: vi.fn(),
  updateJobHistory: vi.fn(),
  softDeleteJobHistory: vi.fn(),
  restoreJobHistory: vi.fn(),
  getEmployeeTimeline: vi.fn(),
}))

// Mock Product Service
const mockCreateProduct = vi.fn()
const mockAddProductPrice = vi.fn()
const mockSoftDeleteProductPrice = vi.fn()
vi.mock('@/lib/services/prod.service', () => ({
  createProduct: (...args: any[]) => mockCreateProduct(...args),
  updateProduct: vi.fn(),
  softDeleteProduct: vi.fn(),
  restoreProduct: vi.fn(),
  addProductPrice: (...args: any[]) => mockAddProductPrice(...args),
  updateProductPrice: vi.fn(),
  softDeleteProductPrice: (...args: any[]) => mockSoftDeleteProductPrice(...args),
  restoreProductPrice: vi.fn(),
  getPriceAsOfDate: vi.fn(),
}))

// Mock Sales Service
const mockCreateSale = vi.fn()
const mockSoftDeleteSale = vi.fn()
const mockUpdateSaleLine = vi.fn()
vi.mock('@/lib/services/sales.service', () => ({
  createSale: (...args: any[]) => mockCreateSale(...args),
  updateSaleHeader: vi.fn(),
  softDeleteSale: (...args: any[]) => mockSoftDeleteSale(...args),
  restoreSale: vi.fn(),
  getSaleDetails: vi.fn(),
  addSaleLine: vi.fn(),
  updateSaleLine: (...args: any[]) => mockUpdateSaleLine(...args),
  softDeleteSaleLine: vi.fn(),
  restoreSaleLine: vi.fn(),
}))

// Mock Payment Service
const mockRecordPayment = vi.fn()
const mockRestorePayment = vi.fn()
vi.mock('@/lib/services/payment.service', () => ({
  recordPayment: (...args: any[]) => mockRecordPayment(...args),
  updatePayment: vi.fn(),
  softDeletePayment: vi.fn(),
  restorePayment: (...args: any[]) => mockRestorePayment(...args),
  getSaleBalance: vi.fn(),
}))

import { createCustomerAction, restoreCustomerAction } from '@/lib/actions/customer.actions'
import { createEmployeeAction, restoreEmployeeAction } from '@/lib/actions/hr.actions'
import { createProductAction, addProductPriceAction, deleteProductPriceAction } from '@/lib/actions/prod.actions'
import { createSaleAction, deleteSaleAction, updateSaleLineAction } from '@/lib/actions/sales.actions'
import { recordPaymentAction, restorePaymentAction } from '@/lib/actions/payment.actions'
import { getEmployeeJobHistoryReport } from '@/lib/services/reports.service'

describe('Server Actions & RBAC Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // ------------------------------------------
  // 1. CUSTOMER ACTIONS
  // ------------------------------------------
  it('createCustomerAction returns fieldErrors on invalid input without calling DB', async () => {
    const res = await createCustomerAction({ custName: '', address: 'Manila', payTerms: 'COD' })
    expect(res.success).toBe(false)
    expect(res.errors?.custName).toBeDefined()
    expect(mockCreateCustomer).not.toHaveBeenCalled()
  })

  it('restoreCustomerAction blocks standard users and allows admin/superadmin', async () => {
    mockGetCurrentAuthUserContext.mockResolvedValueOnce({
      user: { id: 'u1' },
      profile: { role: 'user' },
      rights: ['CUST_VIEW', 'CUST_DEL'],
    })
    const denied = await restoreCustomerAction({ custNo: 'C0001' })
    expect(denied.success).toBe(false)
    expect(denied.error).toMatch(/Only Admin or Superadmin/i)

    mockGetCurrentAuthUserContext.mockResolvedValueOnce({
      user: { id: 'a1' },
      profile: { role: 'admin' },
      rights: [],
    })
    mockRestoreCustomer.mockResolvedValueOnce({ custno: 'C0001' })
    const allowed = await restoreCustomerAction({ custNo: 'C0001' })
    expect(allowed.success).toBe(true)
  })

  // ------------------------------------------
  // 2. HR ACTIONS
  // ------------------------------------------
  it('createEmployeeAction succeeds on valid input and restoreEmployeeAction enforces admin role', async () => {
    mockCreateEmployee.mockResolvedValueOnce({ empno: 'E0010' })
    const created = await createEmployeeAction({
      firstName: 'Keith',
      lastName: 'Aldueza',
      gender: 'M',
      birthDate: '2001-01-01',
      hireDate: '2026-01-01',
      sepDate: '',
    })
    expect(created.success).toBe(true)

    mockGetCurrentAuthUserContext.mockResolvedValueOnce({
      user: { id: 'u1' },
      profile: { role: 'user' },
      rights: [],
    })
    const deniedRestore = await restoreEmployeeAction({ empNo: 'E0010' })
    expect(deniedRestore.success).toBe(false)
  })

  // ------------------------------------------
  // 3. PRODUCT & PRICING ACTIONS
  // ------------------------------------------
  it('deleteProductPriceAction surfaces DB trigger error when deleting sole active price', async () => {
    mockSoftDeleteProductPrice.mockRejectedValueOnce(
      new Error('Cannot delete the only active price history record for product P0001.')
    )
    const res = await deleteProductPriceAction({ prodCode: 'P0001', effDate: '2026-01-01' })
    expect(res.success).toBe(false)
    expect(res.error).toContain('only active price history')
  })

  it('addProductPriceAction creates price entry when valid', async () => {
    mockAddProductPrice.mockResolvedValueOnce({ success: true })
    const res = await addProductPriceAction({
      prodCode: 'P0001',
      effDate: '2026-04-01',
      unitPrice: 599.99,
    })
    expect(res.success).toBe(true)
  })

  it('createProductAction requires PRICE_ADD when initPrice is provided', async () => {
    mockGetCurrentAuthUserContext.mockResolvedValueOnce({
      user: { id: 'u1' },
      profile: { role: 'user' },
      rights: ['PROD_ADD'],
    })
    mockGetCurrentAuthUserContext.mockResolvedValueOnce({
      user: { id: 'u1' },
      profile: { role: 'user' },
      rights: ['PROD_ADD'],
    })
    const denied = await createProductAction({
      prefix: 'HW',
      description: 'Test Mouse',
      unit: 'pc',
      initPrice: 450,
    })
    expect(denied.success).toBe(false)
    expect(denied.error).toMatch(/PRICE_ADD/i)
    expect(mockCreateProduct).not.toHaveBeenCalled()

    mockGetCurrentAuthUserContext.mockResolvedValueOnce({
      user: { id: 'u2' },
      profile: { role: 'user' },
      rights: ['PROD_ADD', 'PRICE_ADD'],
    })
    mockGetCurrentAuthUserContext.mockResolvedValueOnce({
      user: { id: 'u2' },
      profile: { role: 'user' },
      rights: ['PROD_ADD', 'PRICE_ADD'],
    })
    mockCreateProduct.mockResolvedValueOnce({ prodcode: 'HW000' })
    const allowed = await createProductAction({
      prefix: 'HW',
      description: 'Test Mouse',
      unit: 'pc',
      initPrice: 450,
    })
    expect(allowed.success).toBe(true)
  })

  // ------------------------------------------
  // 4. SALES ACTIONS
  // ------------------------------------------
  it('createSaleAction returns generated transNo and surfaces RPC errors cleanly', async () => {
    mockCreateSale.mockResolvedValueOnce('TR0015')
    const ok = await createSaleAction({
      header: { salesDate: '2026-03-20', custNo: 'C0001', empNo: 'E0001' },
      lines: [{ prodCode: 'P0001', quantity: 3 }],
    })
    expect(ok.success).toBe(true)
    expect(ok.transNo).toBe('TR0015')

    mockUpdateSaleLine.mockRejectedValueOnce(
      new Error('Cannot reduce line quantity: new order total (500) is less than paid amount (1000).')
    )
    const blocked = await updateSaleLineAction({
      transNo: 'TR0015',
      prodCode: 'P0001',
      quantity: 1,
    })
    expect(blocked.success).toBe(false)
    expect(blocked.error).toContain('less than paid amount')
  })

  it('deleteSaleAction surfaces active payment guard error', async () => {
    mockSoftDeleteSale.mockRejectedValueOnce(
      new Error('Cannot void sale TR0015: 1 active payment receipt(s) exist.')
    )
    const res = await deleteSaleAction({ transNo: 'TR0015' })
    expect(res.success).toBe(false)
    expect(res.error).toContain('active payment receipt')
  })

  // ------------------------------------------
  // 5. PAYMENT ACTIONS
  // ------------------------------------------
  it('recordPaymentAction returns generated OR number and surfaces overpayment errors', async () => {
    mockRecordPayment.mockResolvedValueOnce('OR0021')
    const ok = await recordPaymentAction({
      transNo: 'TR0015',
      payDate: '2026-03-21',
      amount: 1200,
      payMode: 'CASH',
    })
    expect(ok.success).toBe(true)
    expect(ok.orNo).toBe('OR0021')

    mockRecordPayment.mockRejectedValueOnce(
      new Error('Payment amount (5000) exceeds open balance (300).')
    )
    const overpay = await recordPaymentAction({
      transNo: 'TR0015',
      payDate: '2026-03-21',
      amount: 5000,
      payMode: 'CASH',
    })
    expect(overpay.success).toBe(false)
    expect(overpay.error).toContain('exceeds open balance')
  })

  it('restorePaymentAction enforces Admin/Superadmin role', async () => {
    mockGetCurrentAuthUserContext.mockResolvedValueOnce({
      user: { id: 'u1' },
      profile: { role: 'user' },
      rights: ['PAY_ADD'],
    })
    const denied = await restorePaymentAction({ orNo: 'OR0021' })
    expect(denied.success).toBe(false)
    expect(denied.error).toMatch(/Only Admin or Superadmin/i)

    mockGetCurrentAuthUserContext.mockResolvedValueOnce({
      user: { id: 'sa1' },
      profile: { role: 'superadmin' },
      rights: [],
    })
    mockRestorePayment.mockResolvedValueOnce({ orno: 'OR0021' })
    const allowed = await restorePaymentAction({ orNo: 'OR0021' })
    expect(allowed.success).toBe(true)
  })

  // ------------------------------------------
  // 6. REPORTS COMPOUND RBAC CHECK
  // ------------------------------------------
  it('getEmployeeJobHistoryReport rejects user missing JHIST_VIEW even if REP_JOBHIST is granted', async () => {
    mockGetCurrentAuthUserContext.mockResolvedValueOnce({
      user: { id: 'u1' },
      profile: { role: 'user' },
      rights: ['REP_JOBHIST'], // Missing JHIST_VIEW
    })

    await expect(getEmployeeJobHistoryReport({ empNo: 'E0001' })).rejects.toThrow(
      /Missing required permission\(s\): JHIST_VIEW/i
    )
  })
})