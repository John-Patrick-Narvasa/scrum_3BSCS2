// ============================================================================
// AUTHENTICATION SCHEMA VALIDATION
// Refactored per Clarified Logic Flows (w/o Captcha):
//   1. Register: Real email domain check, password rules, password confirm match
//   2. Login: Email and password credentials format
//   3. Reset (Forgot Password): Registered email check, 6-digit OTP, new password match
//   4. Set Pass (When Logged In): Current password, new password rules, confirmation match
// ============================================================================
import { z } from 'zod'

// --- PASSWORD COMPLEXITY RULES ---
// Minimum 8 chars, at least 1 uppercase, 1 lowercase, and 1 number
export const passwordRules = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')

// --- ALLOWED REAL EMAIL DOMAINS ---
// Enforces legitimate domain check during user onboarding
export const ALLOWED_EMAIL_DOMAINS = [
  'gmail.com',
  'neu.edu.ph',
  'outlook.com',
  'hotmail.com',
  'yahoo.com',
  'icloud.com',
  'live.com',
  'proton.me',
  'protonmail.com',
] as const

// --- REAL EMAIL VALIDATION SCHEMA ---
// Decision — Real email? (Decision check in Register Flow 1 Path A)
export const realEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .refine(
    (email) => {
      const parts = email.split('@')
      if (parts.length !== 2) return false
      const domain = parts[1].toLowerCase()
      return ALLOWED_EMAIL_DOMAINS.includes(domain as (typeof ALLOWED_EMAIL_DOMAINS)[number])
    },
    {
      message: `Only verified email providers and institutional domains are accepted (@gmail.com, @neu.edu.ph, @outlook.com, @yahoo.com, etc.). Unrecognized or temporary domains are disallowed.`,
    }
  )

// ============================================================================
// FLOW 1: REGISTER SCHEMA (Path A: Input Needed Fields, w/o captcha)
// Checks:
// 1. Real email? -> realEmailSchema
// 2. Password rules -> passwordRules
// 3. Confirm password correct? -> refine comparison
// ============================================================================
export const registerSchema = z
  .object({
    firstName: z.string().trim().min(2, 'First name must be at least 2 characters').optional(),
    firstname: z.string().trim().min(2, 'First name must be at least 2 characters').optional(),
    lastName: z.string().trim().min(2, 'Last name must be at least 2 characters').optional(),
    lastname: z.string().trim().min(2, 'Last name must be at least 2 characters').optional(),
    email: realEmailSchema,
    password: passwordRules,
    confirmPassword: z.string().optional(),
  })
  .refine((data) => !data.confirmPassword || data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  })
  .transform((data) => ({
    ...data,
    firstName: data.firstName || data.firstname || '',
    lastName: data.lastName || data.lastname || '',
  }))

// ============================================================================
// OTP VERIFICATION SCHEMA (Flow 1 Path B & Flow 3 Reset)
// Decision — Correct OTP? (6-digit numeric token)
// ============================================================================
export const verifyOtpSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  token: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit numeric code'),
  type: z.enum(['signup', 'recovery']),
})

// ============================================================================
// FLOW 2: LOGIN SCHEMA (Path A: Input Email & Password)
// Accepts any standard email format for sign-in
// ============================================================================
export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional(),
})

// ============================================================================
// FLOW 3: RESET (FORGOT PASSWORD) EMAIL SCHEMA
// Decision — Exist email? (Used to trigger password recovery OTP)
// ============================================================================
export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
})

// ============================================================================
// FLOW 3: RESET PASSWORD (CHANGE PASS -> CONFIRMED PASS)
// Decision — Correct / match?
// ============================================================================
export const resetPasswordSchema = z
  .object({
    password: passwordRules,
    confirmPassword: z.string().min(1, 'Confirm password is required'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  })

// ============================================================================
// SET INITIAL PASSWORD SCHEMA (First-time provisioned logins)
// ============================================================================
export const setPasswordSchema = z
  .object({
    password: passwordRules,
    confirmPassword: z.string().min(8, 'Confirm password is required'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  })

// ============================================================================
// FLOW 4: SET PASS (WHEN LOGGED IN - SETTINGS)
// Requirements:
// 1. Input past password (currentPassword) -> Verified before updating
// 2. Set new pass & confirm pass -> Must match and adhere to rules
// 3. New password cannot be the same as current password
// ============================================================================
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    password: passwordRules,
    confirmPassword: z.string().min(8, 'Confirm password is required'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "New passwords don't match",
    path: ['confirmPassword'],
  })
  .refine((data) => data.currentPassword !== data.password, {
    message: 'New password cannot be the same as your current password',
    path: ['password'],
  })

// --- EXPORTED TYPES ---
export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
export type SetPasswordInput = z.infer<typeof setPasswordSchema>
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>
