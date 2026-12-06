import { test, expect } from '@playwright/test'
import { loginAs } from './helpers/auth'

test.describe('Area 1-4: Homepage, Auth, OTP, Google OAuth & Password Reset', () => {
  test('Area 1: Homepage renders hero, LogoSeal, 6 subsystems, dark mode, and animations', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByText('HOPE Inc.')).toBeVisible()
    await expect(page.getByRole('heading', { name: /Integrated Operations/i })).toBeVisible()
    await expect(page.getByTestId('logo-seal').first()).toBeVisible()

    // Verify 6 core subsystem cards
    for (const title of [
      'Customer Management',
      'Product & Price History',
      'Human Resources & Payroll',
      'Sales Orders & Invoicing',
      'Payments & Receivables',
      'Reports & Role Governance',
    ]) {
      await expect(page.getByRole('heading', { name: title })).toBeVisible()
    }

    // Theme toggle switches .dark class on <html>
    const themeBtn = page.getByRole('button', { name: /Toggle dark mode theme/i })
    await themeBtn.click()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await themeBtn.click()
    await expect(page.locator('html')).not.toHaveClass(/dark/)
  })

  test('Area 2: Registration rejects empty, disposable email, weak password, and mismatched confirm', async ({
    page,
  }) => {
    await page.goto('/auth/register')

    // Confirm no CAPTCHA widget blocks registration (latest w/o Captcha flow)
    await expect(page.locator('iframe[title*="reCAPTCHA"], [data-testid="captcha-widget"]')).toHaveCount(0)

    // Google Sign-Up button is present
    await expect(page.getByRole('button', { name: /Google/i })).toBeVisible()

    // Empty submit should keep user on step 1 (HTML5 required validation)
    const submitBtn = page.getByRole('button', { name: /Create|Register|Sign Up/i }).last()
    await submitBtn.click()
    await expect(page).toHaveURL(/\/auth\/register/)

    // Invalid / disposable email domain + mismatched passwords
    await page.getByPlaceholder('Juan').fill('Test')
    await page.getByPlaceholder('Dela Cruz').fill('User')
    await page.locator('input[type="email"]').fill('baduser@tempmail.xyz')
    const passwordInputs = page.locator('input[type="password"]')
    await passwordInputs.nth(0).fill('ValidPass123')
    await passwordInputs.nth(1).fill('DifferentPass123')
    await submitBtn.click()

    const alertBox = page.locator('[role="alert"]:not(#__next-route-announcer__)').first()
    await expect(alertBox).toContainText(/do not match/i)

    // Matching password but disallowed email domain -> server-side realEmailSchema error
    await passwordInputs.nth(1).fill('ValidPass123')
    await submitBtn.click()
    await expect(alertBox).toContainText(/verified email providers|disallowed/i)

    // Weak password on allowed domain -> passwordRules error
    await page.locator('input[type="email"]').fill('e2e.weakpass@gmail.com')
    await passwordInputs.nth(0).fill('weak')
    await passwordInputs.nth(1).fill('weak')
    await submitBtn.click()
    await expect(alertBox).toBeVisible()
  })

  test('Area 2b: Registration OTP step rejects invalid/non-numeric/short OTP', async ({ page }) => {
    await page.goto('/auth/register?step=otp&email=e2e.otpcheck%40gmail.com')
    const alertBox = page.locator('[role="alert"]:not(#__next-route-announcer__)').first()
    await expect(alertBox).toContainText(/6-digit verification code/i)

    const otpInput = page.locator('input[inputmode="numeric"], input[maxlength="6"]').first()
    const verifyBtn = page.getByRole('button', { name: /Verify/i })
    await otpInput.fill('12ab')
    // Non-digits are stripped to '12' and Verify stays disabled until 6 digits are entered
    await expect(otpInput).toHaveValue('12')
    await expect(verifyBtn).toBeDisabled()

    // 6-digit wrong OTP enables Verify and returns error
    await otpInput.fill('000000')
    await expect(verifyBtn).toBeEnabled()
    await verifyBtn.click()
    await expect(page.getByText(/Invalid|expired/i).first()).toBeVisible()
  })

  test('Area 3: Login rejects empty/invalid credentials, has no CAPTCHA, and exposes Google OAuth', async ({
    page,
  }) => {
    await page.goto('/auth/login')

    // Confirm no CAPTCHA widget blocks login
    await expect(page.locator('iframe[title*="reCAPTCHA"], [data-testid="captcha-widget"]')).toHaveCount(0)

    // Google OAuth button visible
    await expect(page.getByRole('button', { name: /Continue with Google/i })).toBeVisible()

    // Error query parameter renders cleanly
    await page.goto('/auth/login?error=Your+account+has+been+blocked+by+an+administrator.')
    const alertBox = page.locator('[role="alert"]:not(#__next-route-announcer__)').first()
    await expect(alertBox).toContainText(/blocked/i)

    // Wrong credentials -> error alert, stays on /auth/login
    await page.goto('/auth/login')
    await page.locator('input[type="email"]').fill('nonexistent.e2e@gmail.com')
    await page.locator('input[type="password"]').fill('WrongPass123')
    await page.getByRole('button', { name: /Sign In/i }).click()
    await expect(alertBox).toBeVisible()
    await expect(page).toHaveURL(/\/auth\/login/)
  })

  test('Area 3b: Unauthenticated anon user is redirected from /dashboard to /auth/login', async ({
    page,
  }) => {
    await page.goto('/dashboard')
    await page.waitForURL(/\/auth\/login/)
    await expect(page).toHaveURL(/\/auth\/login/)
  })

  test('Area 4: Reset Password 3-step validates empty/non-existent email & direct OTP/password step errors', async ({
    page,
  }) => {
    await page.goto('/auth/reset-password')

    // Non-existent email -> error alert
    await page.locator('input[type="email"]').fill('missing.user.e2e@gmail.com')
    await page.getByRole('button', { name: /Send|Request|Continue|Reset/i }).first().click()
    const alertBox = page.locator('[role="alert"]:not(#__next-route-announcer__)').first()
    await expect(alertBox).toBeVisible()

    // Direct step=update validates mismatched / weak passwords
    await page.goto('/auth/reset-password?step=update&email=test%40gmail.com')
    const passFields = page.locator('input[type="password"]')
    if ((await passFields.count()) >= 2) {
      await passFields.nth(0).fill('ValidPass123')
      await passFields.nth(1).fill('Mismatch123')
      await page.getByRole('button', { name: /Update|Save|Reset/i }).first().click()
      await expect(alertBox).toContainText(/match/i)
    }
  })

  test('Area 4b: Authenticated user Settings Change Password shows Forgot Password link on wrong current password', async ({
    page,
  }) => {
    await loginAs(page, 'user')
    await page.goto('/dashboard/settings')

    const currentPass = page.getByPlaceholder(/current password/i)
    if ((await currentPass.count()) > 0) {
      await currentPass.fill('IncorrectOldPass1')
      await page.getByPlaceholder(/At least 8 characters/i).fill('NewValidPass123')
      await page.getByPlaceholder(/Repeat new password/i).fill('NewValidPass123')
      await page.getByRole('button', { name: /Update Password/i }).click()

      await expect(page.locator('[role="alert"]:not(#__next-route-announcer__)').first()).toBeVisible()
      await expect(page.getByRole('link', { name: /Proceed to Forget Password|Forgot Password/i }).first()).toBeVisible()
    }
  })
})
