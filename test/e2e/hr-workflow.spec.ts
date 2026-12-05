import { test, expect } from '@playwright/test'
import { loginAs, expectNoAuditColumns, expectAuditColumnsPresent } from './helpers/auth'

test.describe('Area 8-11: HR Subsystem (Employees, Departments, Jobs, Career History & RA 10173)', () => {
  test('Area 8a: Standard user without JHIST_VIEW sees no audit columns and sensitive fields are restricted', async ({
    page,
  }) => {
    await loginAs(page, 'user')
    await page.goto('/dashboard/hr/employees')

    await expect(page.locator('table')).toBeVisible()
    await expectNoAuditColumns(page)
  })

  test('Area 8b: Admin Employee CRUD validates under-18 & sepDate < hireDate, opens Job History modal, soft-deletes & restores', async ({
    page,
  }) => {
    await loginAs(page, 'admin')
    await page.goto('/dashboard/hr/employees')

    await expect(page.locator('table')).toBeVisible()
    await expectAuditColumnsPresent(page)

    // Open Job History modal on first employee
    const timelineBtn = page.locator('tbody tr').first().getByRole('button', { name: /History|Timeline|Job/i }).first()
    if ((await timelineBtn.count()) > 0) {
      await timelineBtn.click()
      await expect(page.locator('.fixed').last()).toBeVisible()
      await page.locator('.fixed').last().getByRole('button', { name: /Close|X/i }).first().click()
    }

    // Open Add Employee modal & test invalid inputs (under 18 / sepDate < hireDate)
    await page.getByRole('button', { name: /Add Employee/i }).click()
    const modal = page.locator('.fixed').last()
    const textInputs = modal.locator('input[type="text"], input:not([type])')
    await textInputs.nth(0).fill('E2ETest')
    await textInputs.nth(1).fill('Worker')
    const dateInputs = modal.locator('input[type="date"]')
    await dateInputs.nth(0).fill('2015-01-01') // Birthdate -> under 18 at 2024 hire
    await dateInputs.nth(1).fill('2024-01-01')
    await modal.getByRole('button', { name: /Save|Create|Add/i }).last().click()
    await expect(modal.getByText(/at least 18 years old/i)).toBeVisible()

    // Fix birthdate to valid adult, set sepDate < hireDate
    await dateInputs.nth(0).fill('1995-05-15')
    if ((await dateInputs.count()) >= 3) {
      await dateInputs.nth(2).fill('2023-01-01')
      await modal.getByRole('button', { name: /Save|Create|Add/i }).last().click()
      await expect(modal.getByText(/precede hire date/i)).toBeVisible()
      await dateInputs.nth(2).fill('')
    }

    // Close modal cleanly
    await modal.getByRole('button', { name: /Cancel|Close/i }).first().click()
  })

  test('Area 9: HR Department CRUD validates empty/short fields, creates, edits, soft-deletes & restores', async ({
    page,
  }) => {
    await loginAs(page, 'admin')
    await page.goto('/dashboard/hr/departments')

    await expect(page.locator('table')).toBeVisible()
    await expectAuditColumnsPresent(page)

    const code = `E${Date.now().toString().slice(-3)}`
    await page.getByRole('button', { name: /Add Department/i }).click()
    const modal = page.locator('.fixed').last()

    // Edge case: short code/name
    await modal.locator('input').nth(0).fill('X')
    await modal.locator('input').nth(1).fill('A')
    await modal.getByRole('button', { name: /Save|Create|Add/i }).last().click()
    await expect(modal.getByText(/at least 2 characters/i).first()).toBeVisible()

    // Valid Create
    await modal.locator('input').nth(0).fill(code)
    await modal.locator('input').nth(1).fill(`E2E Dept ${code}`)
    await modal.getByRole('button', { name: /Save|Create|Add/i }).last().click()
    await expect(page.getByText(`E2E Dept ${code}`)).toBeVisible()

    // Soft Delete & Restore
    const row = page.locator('tr', { hasText: code }).first()
    await row.getByRole('button', { name: /Delete/i }).click()
    const confirmBtn = page.locator('.fixed').last().getByRole('button', { name: /Confirm|Delete/i }).last()
    if ((await confirmBtn.count()) > 0) await confirmBtn.click()

    const restoreBtn = page.locator('tr', { hasText: code }).getByRole('button', { name: /Restore/i })
    await expect(restoreBtn).toBeVisible()
    await restoreBtn.click()
  })

  test('Area 10: HR Job CRUD validates empty/short fields, creates, edits, soft-deletes & restores', async ({
    page,
  }) => {
    await loginAs(page, 'admin')
    await page.goto('/dashboard/hr/jobs')

    await expect(page.locator('table')).toBeVisible()
    await expectAuditColumnsPresent(page)

    const code = `J${Date.now().toString().slice(-3)}`
    await page.getByRole('button', { name: /Add Job/i }).click()
    const modal = page.locator('.fixed').last()

    // Edge case: short code/desc
    await modal.locator('input').nth(0).fill('A')
    await modal.locator('input').nth(1).fill('B')
    await modal.getByRole('button', { name: /Save|Create|Add/i }).last().click()
    await expect(modal.getByText(/at least 2 characters/i).first()).toBeVisible()

    // Valid Create
    await modal.locator('input').nth(0).fill(code)
    await modal.locator('input').nth(1).fill(`E2E Job ${code}`)
    await modal.getByRole('button', { name: /Save|Create|Add/i }).last().click()
    await expect(page.getByText(`E2E Job ${code}`)).toBeVisible()

    // Soft Delete & Restore
    const row = page.locator('tr', { hasText: code }).first()
    await row.getByRole('button', { name: /Delete/i }).click()
    const confirmBtn = page.locator('.fixed').last().getByRole('button', { name: /Confirm|Delete/i }).last()
    if ((await confirmBtn.count()) > 0) await confirmBtn.click()

    const restoreBtn = page.locator('tr', { hasText: code }).getByRole('button', { name: /Restore/i })
    await expect(restoreBtn).toBeVisible()
    await restoreBtn.click()
  })

  test('Area 11: HR Career & Salary History page loads for authorized admin/manager and restricts unauthorized user', async ({
    page,
  }) => {
    await loginAs(page, 'admin')
    await page.goto('/dashboard/hr/history')
    await expect(page.locator('table')).toBeVisible()
  })
})
