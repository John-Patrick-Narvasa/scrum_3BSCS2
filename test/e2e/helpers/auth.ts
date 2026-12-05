import { Page, test, expect } from '@playwright/test'

export type TestRole = 'pending' | 'user' | 'manager' | 'admin' | 'superadmin'

export interface RoleCredentials {
  email: string
  password: string
}

export function getRoleCredentials(role: TestRole): RoleCredentials | null {
  const map: Record<TestRole, { email?: string; password?: string }> = {
    pending: {
      email: process.env.E2E_PENDING_EMAIL,
      password: process.env.E2E_PENDING_PASSWORD,
    },
    user: {
      email: process.env.E2E_USER_EMAIL,
      password: process.env.E2E_USER_PASSWORD,
    },
    manager: {
      email: process.env.E2E_MANAGER_EMAIL,
      password: process.env.E2E_MANAGER_PASSWORD,
    },
    admin: {
      email: process.env.E2E_ADMIN_EMAIL,
      password: process.env.E2E_ADMIN_PASSWORD,
    },
    superadmin: {
      email: process.env.E2E_SUPERADMIN_EMAIL,
      password: process.env.E2E_SUPERADMIN_PASSWORD,
    },
  }

  const entry = map[role]
  if (!entry?.email || !entry?.password) return null
  return { email: entry.email, password: entry.password }
}

export async function loginAs(page: Page, role: TestRole): Promise<void> {
  const creds = getRoleCredentials(role)
  test.skip(!creds, `Missing E2E_${role.toUpperCase()}_EMAIL / PASSWORD environment variables`)
  if (!creds) return

  await page.goto('/auth/login')
  await page.locator('input[type="email"]').fill(creds.email)
  await page.locator('input[type="password"]').fill(creds.password)
  await page.getByRole('button', { name: /Sign In/i }).click()
  await page.waitForURL(/\/dashboard/, { timeout: 20_000 })
}

export async function expectNoAuditColumns(page: Page): Promise<void> {
  const headers = await page.locator('table thead th').allTextContents()
  const normalized = headers.map((h) => h.trim().toLowerCase())
  expect(normalized).not.toContain('status')
  expect(normalized).not.toContain('stamp')
}

export async function expectAuditColumnsPresent(page: Page): Promise<void> {
  const headers = await page.locator('table thead th').allTextContents()
  const normalized = headers.map((h) => h.trim().toLowerCase())
  expect(normalized).toContain('status')
  expect(normalized).toContain('stamp')
}
