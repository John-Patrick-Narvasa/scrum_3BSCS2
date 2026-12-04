// ============================================================================
// GOOGLE REGISTRATION OAUTH CALLBACK (Zero Supabase writes before OTP)
// Exchanges Google authorization code for verified email/name, dispatches
// a 6-digit OTP, stores encrypted pending state in HTTP-only cookie, and
// redirects to /auth/register?step=otp&email=... without touching Supabase.
// ============================================================================

import crypto from 'crypto'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { checkEmailExists, exchangeGoogleRegisterCode } from '@/lib/services/auth.service'
import { sendOtpEmail } from '@/lib/services/email.service'
import { encodePendingRegistration, generateNumericOtp } from '@/lib/services/otp.service'

function redirectWithError(origin: string, message: string) {
  return NextResponse.redirect(
    `${origin}/auth/register?error=${encodeURIComponent(message)}`
  )
}

function statesMatch(expected: string | undefined, actual: string | null): boolean {
  if (!expected || !actual) return false
  const a = Buffer.from(expected)
  const b = Buffer.from(actual)
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const oauthError = searchParams.get('error')
  const code = searchParams.get('code')
  const state = searchParams.get('state')

  const cookieStore = await cookies()
  const expectedState = cookieStore.get('hope_google_oauth_state')?.value
  cookieStore.delete('hope_google_oauth_state')

  if (oauthError) {
    return redirectWithError(origin, 'Google sign-up was cancelled or denied.')
  }

  if (!code || !statesMatch(expectedState, state)) {
    return redirectWithError(
      origin,
      'Invalid or expired Google registration state. Please try again.'
    )
  }

  try {
    const profile = await exchangeGoogleRegisterCode(code, origin)

    const exists = await checkEmailExists(profile.email)
    if (exists) {
      return redirectWithError(
        origin,
        'An account with this Google email already exists. Please sign in instead.'
      )
    }

    const otp = generateNumericOtp()
    const emailRes = await sendOtpEmail({
      to: profile.email,
      otp,
      type: 'signup',
      name: profile.firstName,
    })

    if (!emailRes.success) {
      return redirectWithError(
        origin,
        `Failed to deliver verification code: ${emailRes.error || 'Email error'}`
      )
    }

    // High-entropy password used only to provision the Supabase Auth user after OTP verification;
    // the user logs in via Google OAuth (or can reset password later if desired).
    const generatedPassword = `${crypto.randomBytes(24).toString('base64url')}Aa1!`

    const token = encodePendingRegistration({
      email: profile.email,
      password: generatedPassword,
      firstName: profile.firstName,
      lastName: profile.lastName,
      otp,
      expiresAt: Date.now() + 10 * 60 * 1000,
    })

    cookieStore.set('hope_pending_reg', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 600,
      path: '/',
    })

    return NextResponse.redirect(
      `${origin}/auth/register?step=otp&email=${encodeURIComponent(profile.email)}`
    )
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Google registration verification failed.'
    return redirectWithError(origin, message)
  }
}
