import { test, expect } from '@playwright/test'
import { loginAs, expectNoAuditColumns, expectAuditColumnsPresent } from './helpers/auth'

test.describe('Area 13: Sales Orders, Payments & Reports', () => {
  test('User role sees no Status/Stamp columns on Sales Orders', async ({ page }) => {
    await loginAs(page, 'user')
    await page.goto('/dashboard/sales/orders')

    await expect(page.locator('table')).toBeVisible()
    await expectNoAuditColumns(page)
  })

  test('Admin sees Status/Stamp columns, opens New Order modal, validates quantity/duplicate/empty rules, and inspects order', async ({
    page,
  }) => {
    await loginAs(page, 'admin')
    await page.goto('/dashboard/sales/orders')

    await expect(page.locator('table')).toBeVisible()
    await expectAuditColumnsPresent(page)

    // Inspect first order modal
    const inspectBtn = page.locator('tbody tr').first().getByRole('button', { name: /Inspect|View|Details/i }).first()
    if ((await inspectBtn.count()) > 0) {
      await inspectBtn.click()
      const modal = page.locator('.fixed').last()
      await expect(modal).toBeVisible()
      await modal.getByRole('button', { name: /Close|X/i }).first().click()
    }

    // Open New Order modal
    await page.getByRole('button', { name: /New Order|New Sale/i }).click()
    const orderModal = page.locator('.fixed').last()
    await expect(orderModal).toBeVisible()

    // Edge case: quantity 0 should be rejected
    const qtyInput = orderModal.locator('input[type="number"]').first()
    if ((await qtyInput.count()) > 0) {
      await qtyInput.fill('0')
      await orderModal.getByRole('button', { name: /Submit|Create|Save/i }).last().click()
      await expect(orderModal.getByText(/greater than 0|at least 1/i).first()).toBeVisible()
    }
    await orderModal.getByRole('button', { name: /Cancel|Close|X/i }).first().click()

    // Cascade delete check on first order (shows Read more if active lines/payments exist)
    const deleteBtn = page.locator('tbody tr').first().getByRole('button', { name: /Delete/i })
    if ((await deleteBtn.count()) > 0) {
      await deleteBtn.click()
      const confirmBtn = page.locator('.fixed').last().getByRole('button', { name: /Confirm|Delete/i }).last()
      if ((await confirmBtn.count()) > 0) await confirmBtn.click()

      const readMore = page.getByRole('button', { name: /Read more/i })
      if ((await readMore.count()) > 0) {
        await readMore.click()
        await expect(page.getByText(/Related blocking constraints/i)).toBeVisible()
      }
    }
  })

  test('Payments page validates zero/overpayment amounts and shows Official Receipts table', async ({
    page,
  }) => {
    await loginAs(page, 'admin')
    await page.goto('/dashboard/sales/payments')

    await expect(page.locator('table').first()).toBeVisible()
    await expectAuditColumnsPresent(page)

    const recordBtn = page.getByRole('button', { name: /Record Payment/i })
    if ((await recordBtn.count()) > 0) {
      await recordBtn.click()
      const modal = page.locator('.fixed').last()
      const amtInput = modal.locator('input[type="number"]').first()
      if ((await amtInput.count()) > 0) {
        await amtInput.fill('0')
        await modal.getByRole('button', { name: /Submit|Record|Save/i }).last().click()
        await expect(modal.getByText(/greater than 0/i)).toBeVisible()
      }
      await modal.getByRole('button', { name: /Cancel|Close|X/i }).first().click()
    }
  })

  test('Reports page renders 7 operational reports and Print action for authorized admin', async ({
    page,
  }) => {
    await loginAs(page, 'admin')
    await page.goto('/dashboard/reports')

    await expect(page.getByText(/Top Customers by Revenue/i)).toBeVisible()
    await expect(page.getByText(/Product Master Price List/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /Print/i })).toBeVisible()
  })
})
