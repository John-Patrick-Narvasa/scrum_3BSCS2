import { test, expect } from '@playwright/test'
import { loginAs, expectNoAuditColumns, expectAuditColumnsPresent } from './helpers/auth'

test.describe('Area 12: Product Subsystem & Price History', () => {
  test('User role sees no Status/Stamp columns on Product Catalog', async ({ page }) => {
    await loginAs(page, 'user')
    await page.goto('/dashboard/product/catalog')

    await expect(page.locator('table')).toBeVisible()
    await expectNoAuditColumns(page)
  })

  test('Admin sees Status/Stamp columns, validates empty/invalid inputs, opens Pricing Modal, and performs CRUD', async ({
    page,
  }) => {
    await loginAs(page, 'admin')
    await page.goto('/dashboard/product/catalog')

    await expect(page.locator('table')).toBeVisible()
    await expectAuditColumnsPresent(page)

    const prodCode = `E2E${Date.now().toString().slice(-4)}`

    // Open Add Product Modal
    await page.getByRole('button', { name: /Add Product/i }).click()
    const modal = page.locator('.fixed').last()

    // Edge case: short description
    await modal.locator('input').nth(0).fill('X')
    await modal.locator('input').nth(1).fill('Y')
    await modal.getByRole('button', { name: /Save|Create|Add/i }).last().click()
    await expect(modal.getByText(/at least 2 characters/i).first()).toBeVisible()

    // Valid Create
    await modal.locator('input').nth(0).fill(prodCode)
    await modal.locator('input').nth(1).fill(`E2E Product ${prodCode}`)
    await modal.getByRole('button', { name: /Save|Create|Add/i }).last().click()
    await expect(page.getByText(prodCode)).toBeVisible()

    // Open Pricing Modal & validate negative/zero price rejection
    const row = page.locator('tr', { hasText: prodCode }).first()
    await row.getByRole('button', { name: /Pricing|Price/i }).click()
    const priceModal = page.locator('.fixed').last()
    await expect(priceModal).toBeVisible()

    const priceInput = priceModal.locator('input[type="number"]').first()
    if ((await priceInput.count()) > 0) {
      await priceInput.fill('0')
      await priceModal.getByRole('button', { name: /Add Price|Save/i }).click()
      await expect(priceModal.getByText(/greater than 0/i)).toBeVisible()

      await priceInput.fill('150.50')
      await priceModal.getByRole('button', { name: /Add Price|Save/i }).click()
      await expect(priceModal.getByText(/150\.50/)).toBeVisible()
    }
    await priceModal.getByRole('button', { name: /Close|X/i }).first().click()

    // Soft Delete & Restore
    await row.getByRole('button', { name: /Delete/i }).click()
    const confirmBtn = page.locator('.fixed').last().getByRole('button', { name: /Confirm|Delete/i }).last()
    if ((await confirmBtn.count()) > 0) await confirmBtn.click()

    // If blocked by active pricehist, Read more is shown; otherwise Restore is shown
    const readMore = page.getByRole('button', { name: /Read more/i })
    if ((await readMore.count()) > 0) {
      await readMore.click()
      await expect(page.getByText(/Related blocking constraints/i)).toBeVisible()
    } else {
      const restoreBtn = page.locator('tr', { hasText: prodCode }).getByRole('button', { name: /Restore/i })
      await expect(restoreBtn).toBeVisible()
      await restoreBtn.click()
    }
  })
})
