import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { resolveOriginFromHeaders } from '@/lib/utils/origin'
import {
  decodeGoogleOAuthState,
  encodePendingRegistration,
  generateNumericOtp,
} from '@/lib/services/otp.service'
import { sendOtpEmail } from '@/lib/services/email.service'

interface GoogleIdPayload {
  email?: string
  email_verified?: boolean
  given_name?: string
  family_name?: string
  name?: string
  aud?: string
}

function decodeJwtPayload(idToken: string): GoogleIdPayload | null {
  try {
    const parts = idToken.split('.')
    if (parts.length !== 3) return null
    const json = Buffer.from(parts[1], 'base64url').toString('utf8')
    return JSON.parse(json) as GoogleIdPayload
  } catch {
    return null
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const origin = resolveOriginFromHeaders(request.headers, request.url)
  const code = url.searchParams.get('code')
  const returnedState = url.searchParams.get('state')
  const oauthError = url.searchParams.get('error')

  const cookieStore = await cookies()
  const stateCookie = cookieStore.get('hope_google_oauth')?.value
  const oauthState = stateCookie ? decodeGoogleOAuthState(stateCookie) : null
  const flow = oauthState?.flow ?? 'login'
  const errorRedirectBase = flow === 'register' ? `${origin}/auth/register` : `${origin}/auth/login`

  if (oauthError) {
    cookieStore.delete('hope_google_oauth')
    return NextResponse.redirect(
      `${errorRedirectBase}?error=${encodeURIComponent(
        oauthError === 'access_denied'
          ? 'Google sign-in was cancelled.'
          : `Google authentication failed: ${oauthError}`
      )}`
    )
  }

  if (!code || !returnedState || !oauthState || oauthState.state !== returnedState) {
    cookieStore.delete('hope_google_oauth')
    return NextResponse.redirect(
      `${errorRedirectBase}?error=${encodeURIComponent(
        'OAuth session expired or invalid state. Please try again.'
      )}`
    )
  }

  cookieStore.delete('hope_google_oauth')

  const clientId =
    process.env.CLIENT_ID?.trim().replace(/^["']|["']$/g, '') ||
    process.env.GOOGLE_CLIENT_ID?.trim().replace(/^["']|["']$/g, '')
  const clientSecret =
    process.env.CLIENT_SECRET?.trim().replace(/^["']|["']$/g, '') ||
    process.env.GOOGLE_CLIENT_SECRET?.trim().replace(/^["']|["']$/g, '')

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      `${errorRedirectBase}?error=${encodeURIComponent(
        'Google OAuth credentials (CLIENT_ID / CLIENT_SECRET) are not configured on the server.'
      )}`
    )
  }

  // Exchange authorization code for Google ID token directly with Google
  const redirectUri = `${origin}/api/auth/google/callback`
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  })

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => 'Token exchange failed')
    console.error('[Google OAuth Callback] Token exchange error:', errText)
    return NextResponse.redirect(
      `${errorRedirectBase}?error=${encodeURIComponent(
        'Could not complete Google token exchange. Verify Redirect URI configuration in Google Cloud Console.'
      )}`
    )
  }

  const tokenJson = (await tokenRes.json()) as { id_token?: string }
  const idToken = tokenJson.id_token
  if (!idToken) {
    return NextResponse.redirect(
      `${errorRedirectBase}?error=${encodeURIComponent('Google did not return an ID token.')}`
    )
  }

  const claims = decodeJwtPayload(idToken)
  const email = claims?.email?.trim().toLowerCase()
  if (!email || claims?.email_verified === false || (claims?.aud && claims.aud !== clientId)) {
    return NextResponse.redirect(
      `${errorRedirectBase}?error=${encodeURIComponent('Unable to verify Google account email.')}`
    )
  }

  const fullName = claims?.name || ''
  const nameParts = fullName.split(' ').filter(Boolean)
  const firstName = claims?.given_name || nameParts[0] || 'Google'
  const lastName = claims?.family_name || nameParts.slice(1).join(' ') || 'User'

  const supabase = await createClient()
  const serviceClient = createServiceClient()

  // Check account existence in app_user via SECURITY DEFINER RPC BEFORE inserting anything
  const { data: statusRows } = await serviceClient.rpc('check_email_status', {
    p_email: email,
  })
  const accountRecord = statusRows && statusRows.length > 0 ? statusRows[0] : null
  const exists = Boolean(accountRecord?.exists_in_auth)

  // ========================================================================
  // FLOW 1: REGISTER WITH GOOGLE (STRICT: register -> OTP -> DB insert AFTER OTP)
  // ========================================================================
  if (flow === 'register') {
    if (exists) {
      return NextResponse.redirect(
        `${origin}/auth/login?error=${encodeURIComponent(
          'An account with this Google email already exists. Please sign in instead.'
        )}`
      )
    }

    const otp = generateNumericOtp()
    const emailRes = await sendOtpEmail({
      to: email,
      otp,
      type: 'signup',
      name: firstName,
    })

    if (!emailRes.success) {
      return NextResponse.redirect(
        `${origin}/auth/register?error=${encodeURIComponent(
          `Failed to deliver verification code: ${emailRes.error}`
        )}`
      )
    }

    const pendingToken = encodePendingRegistration({
      mode: 'google_signup',
      email,
      firstName,
      lastName,
      idToken,
      nonce: oauthState.nonce,
      otp,
      expiresAt: Date.now() + 10 * 60 * 1000,
    })

    const redirectResponse = NextResponse.redirect(
      `${origin}/auth/register?step=otp&email=${encodeURIComponent(email)}`
    )
    redirectResponse.cookies.set('hope_pending_reg', pendingToken, {
      httpOnly: true,
      secure: origin.startsWith('https://'),
      sameSite: 'lax',
      maxAge: 600,
      path: '/',
    })
    return redirectResponse
  }

  // ========================================================================
  // FLOW 2: LOGIN WITH GOOGLE
  // ========================================================================
  if (!exists) {
    return NextResponse.redirect(
      `${origin}/auth/login?error=${encodeURIComponent(
        'No account found with this Google email. Please register first.'
      )}`
    )
  }

  if (accountRecord?.account_status === 'blocked') {
    return NextResponse.redirect(
      `${origin}/auth/login?error=${encodeURIComponent(
        'Your account has been blocked by an administrator. Please contact system support.'
      )}`
    )
  }

  const { data: signInData, error: signInErr } = await supabase.auth.signInWithIdToken({
    provider: 'google',
    token: idToken,
    nonce: oauthState.nonce,
  })

  if (signInErr || !signInData.user) {
    return NextResponse.redirect(
      `${origin}/auth/login?error=${encodeURIComponent(
        signInErr?.message || 'Failed to establish Google session with Supabase.'
      )}`
    )
  }

  return NextResponse.redirect(`${origin}/dashboard`)
}
