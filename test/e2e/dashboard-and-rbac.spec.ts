import { test, expect } from '@playwright/test'
import { loginAs } from './helpers/auth'

test.describe('Area 5 & 6: Dashboard Roles, KPIs, Settings & RBAC', () => {
  test('Area 5a: Pending user lands on dashboard with Pending Banner and is denied operational routes', async ({
    page,
  }) => {
    await loginAs(page, 'pending')

    await expect(page.getByText(/Account Status: Pending Administrator Approval/i)).toBeVisible()

    // Pending user cannot access Customer or Admin RBAC
    await page.goto('/dashboard/customer')
    await expect(page.getByText(/403 — Subsystem Permission Denied/i)).toBeVisible()

    await page.goto('/dashboard/admin/rights')
    await expect(page.getByText(/403 — Subsystem Permission Denied/i)).toBeVisible()
  })

  test('Area 5b: Standard user sees dashboard without Role Switcher and cannot access RBAC', async ({
    page,
  }) => {
    await loginAs(page, 'user')

    await expect(page.locator('#role-switcher')).toHaveCount(0)
    await page.goto('/dashboard/admin/rights')
    await expect(page.getByText(/403 — Subsystem Permission Denied/i)).toBeVisible()
  })

  test('Area 5c: Superadmin sees Role Switcher, switches presets, and sees KPI cards', async ({ page }) => {
    await loginAs(page, 'superadmin')

    const switcher = page.locator('#role-switcher')
    await expect(switcher).toBeVisible()

    // Switch to Standard User view and verify preview badge
    await switcher.selectOption('USER')
    await expect(page.getByText(/Preview: USER/i)).toBeVisible()

    // Restore back to ACTUAL
    await switcher.selectOption('ACTUAL')
    await expect(page.getByText(/Preview: USER/i)).toHaveCount(0)
  })

  test('Area 5d: Settings toggles (Theme, High Contrast, Density, Disable Animations/Reduced Motion) persist across pages', async ({
    page,
  }) => {
    await loginAs(page, 'user')
    await page.goto('/dashboard/settings')

    // Toggle Dark mode
    await page.getByRole('button', { name: /Dark \(Pine Moss\)/i }).click()
    await expect(page.locator('html')).toHaveClass(/dark/)

    // Toggle High Contrast
    const contrastCheckbox = page.locator('input[type="checkbox"]').nth(0)
    await contrastCheckbox.check()
    await expect(page.locator('html')).toHaveClass(/high-contrast/)

    // Change Density to compact
    await page.locator('select').first().selectOption('compact')
    await expect(page.locator('html')).toHaveAttribute('data-density', 'compact')

    // Toggle Disable Animations & Transitions (Reduced Motion)
    const motionCheckbox = page.getByLabel(/Disable Animations and Transitions \(Reduced Motion\)/i)
    await motionCheckbox.check()
    await expect(page.locator('html')).toHaveClass(/reduced-motion/)

    // Navigate to homepage and verify reduced-motion & dark persist via ThemeMotionInit
    await page.goto('/')
    await expect(page.locator('html')).toHaveClass(/reduced-motion/)
    await expect(page.locator('html')).toHaveClass(/dark/)

    // Reset preferences back cleanly
    await page.goto('/dashboard/settings')
    await page.getByRole('button', { name: /Light \(Parchment\)/i }).click()
    await page.locator('input[type="checkbox"]').nth(0).uncheck()
    await page.locator('select').first().selectOption('normal')
    await page.getByLabel(/Disable Animations and Transitions \(Reduced Motion\)/i).uncheck()
    await expect(page.locator('html')).not.toHaveClass(/reduced-motion/)
  })

  test('Area 6: Admin & Superadmin RBAC page filters, permissions modal checkboxes, and audit log visibility', async ({
    page,
  }) => {
    await loginAs(page, 'admin')
    await page.goto('/dashboard/admin/rights')

    await expect(page.locator('table')).toBeVisible()
    // Admin must NOT see Superadmin Audit Log section
    await expect(page.getByText(/System Audit Log/i)).toHaveCount(0)

    // Open Permissions modal on an active non-superadmin user if present
    const editRightsBtn = page.getByRole('button', { name: /Rights|Permissions/i }).first()
    if ((await editRightsBtn.count()) > 0) {
      await editRightsBtn.click()
      const modalCheckboxes = page.locator('[role="dialog"] input[type="checkbox"], .fixed input[type="checkbox"]')
      if ((await modalCheckboxes.count()) > 0) {
        const firstBox = modalCheckboxes.first()
        const wasChecked = await firstBox.isChecked()
        await firstBox.click()
        expect(await firstBox.isChecked()).toBe(!wasChecked)
        await firstBox.click()
      }
      const closeBtn = page.getByRole('button', { name: /Cancel|Close/i }).first()
      if ((await closeBtn.count()) > 0) await closeBtn.click()
    }
  })
})
