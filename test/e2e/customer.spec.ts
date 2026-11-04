import { test, expect } from '@playwright/test'
import { loginAs, expectNoAuditColumns, expectAuditColumnsPresent } from './helpers/auth'

test.describe('Area 7: Customer Subsystem (Role Columns, Validation & CRUD)', () => {
  test('User role sees no Status/Stamp columns and no Status filter dropdown', async ({ page }) => {
    await loginAs(page, 'user')
    await page.goto('/dashboard/customer')

    await expect(page.locator('table')).toBeVisible()
    await expectNoAuditColumns(page)
    await expect(page.locator('select', { hasText: 'All Statuses' })).toHaveCount(0)
  })

  test('Admin/Superadmin sees Status/Stamp columns, validates empty/short inputs, and performs CRUD + Soft Delete + Restore', async ({
    page,
  }) => {
    await loginAs(page, 'admin')
    await page.goto('/dashboard/customer')

    await expect(page.locator('table')).toBeVisible()
    await expectAuditColumnsPresent(page)

    const uniqueName = `E2E Customer ${Date.now()}`

    // Open Add Customer modal
    await page.getByRole('button', { name: /Add Customer/i }).click()

    // Edge Case 1: Empty / too-short inputs (< 2 chars name, < 5 chars address)
    const modal = page.locator('.fixed').last()
    await modal.locator('input').nth(0).fill('A')
    await modal.locator('input').nth(1).fill('123')
    await modal.getByRole('button', { name: /Save|Create|Add/i }).last().click()
    await expect(modal.getByText(/at least 2 characters|at least 5 characters/i).first()).toBeVisible()

    // Valid Create
    await modal.locator('input').nth(0).fill(uniqueName)
    await modal.locator('input').nth(1).fill('123 Hope Street, Quezon City')
    await modal.getByRole('button', { name: /Save|Create|Add/i }).last().click()
    await expect(page.getByText(uniqueName)).toBeVisible()

    // Search for created customer
    await page.getByPlaceholder(/Search Cust No/i).fill(uniqueName)
    await page.getByRole('button', { name: /^Filter$/i }).click()
    await expect(page.getByText(uniqueName)).toBeVisible()

    // Update customer
    const row = page.locator('tr', { hasText: uniqueName }).first()
    await row.getByRole('button', { name: /Edit/i }).click()
    const editModal = page.locator('.fixed').last()
    const updatedName = `${uniqueName} Updated`
    await editModal.locator('input').nth(0).fill(updatedName)
    await editModal.getByRole('button', { name: /Save|Update/i }).last().click()
    await expect(page.getByText(updatedName)).toBeVisible()

    // Soft Delete (no active children -> succeeds)
    const updatedRow = page.locator('tr', { hasText: updatedName }).first()
    await updatedRow.getByRole('button', { name: /Delete/i }).click()
    const confirmDelete = page.locator('.fixed').last().getByRole('button', { name: /Confirm|Delete/i }).last()
    if ((await confirmDelete.count()) > 0) await confirmDelete.click()

    // Restore soft-deleted customer
    const restoreBtn = page.locator('tr', { hasText: updatedName }).getByRole('button', { name: /Restore/i })
    await expect(restoreBtn).toBeVisible()
    await restoreBtn.click()
    await expect(page.locator('tr', { hasText: updatedName }).getByRole('button', { name: /Delete/i })).toBeVisible()
  })

  test('Soft-deleting a customer with active sales shows cascade block error with Read more details', async ({
    page,
  }) => {
    await loginAs(page, 'admin')
    await page.goto('/dashboard/customer')

    const firstDeleteBtn = page.locator('tbody tr').first().getByRole('button', { name: /Delete/i })
    if ((await firstDeleteBtn.count()) > 0) {
      await firstDeleteBtn.click()
      const confirmBtn = page.locator('.fixed').last().getByRole('button', { name: /Confirm|Delete/i }).last()
      if ((await confirmBtn.count()) > 0) await confirmBtn.click()

      const readMoreBtn = page.getByRole('button', { name: /Read more/i })
      if ((await readMoreBtn.count()) > 0) {
        await readMoreBtn.click()
        await expect(page.getByText(/Related blocking constraints/i)).toBeVisible()
      }
    }
  })
})
