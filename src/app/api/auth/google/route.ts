import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { resolveOriginFromHeaders } from '@/lib/utils/origin'
import { encodeGoogleOAuthState } from '@/lib/services/otp.service'

/**
 * Initiates direct Google OAuth 2.0 Authorization Code flow using the app's own domain
 * so Google displays the deployed website domain rather than `<project>.supabase.co`.
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const flowParam = url.searchParams.get('flow') === 'register' ? 'register' : 'login'
  const origin = resolveOriginFromHeaders(request.headers, request.url)

  const clientId =
    process.env.CLIENT_ID?.trim().replace(/^["']|["']$/g, '') ||
    process.env.GOOGLE_CLIENT_ID?.trim().replace(/^["']|["']$/g, '')

  const targetErrorPage = flowParam === 'register' ? '/auth/register' : '/auth/login'

  if (!clientId) {
    return NextResponse.redirect(
      `${origin}${targetErrorPage}?error=${encodeURIComponent(
        'Google OAuth CLIENT_ID is not configured in environment variables.'
      )}`
    )
  }

  const state = crypto.randomBytes(24).toString('hex')
  const rawNonce = crypto.randomBytes(24).toString('hex')
  const hashedNonce = crypto.createHash('sha256').update(rawNonce).digest('hex')

  const signedStateToken = encodeGoogleOAuthState({
    state,
    flow: flowParam,
    nonce: rawNonce,
    expiresAt: Date.now() + 10 * 60 * 1000,
  })

  const redirectUri = `${origin}/api/auth/google/callback`
  const googleAuthUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  googleAuthUrl.searchParams.set('client_id', clientId)
  googleAuthUrl.searchParams.set('redirect_uri', redirectUri)
  googleAuthUrl.searchParams.set('response_type', 'code')
  googleAuthUrl.searchParams.set('scope', 'openid email profile')
  googleAuthUrl.searchParams.set('state', state)
  googleAuthUrl.searchParams.set('nonce', hashedNonce)
  googleAuthUrl.searchParams.set('prompt', 'select_account')
  googleAuthUrl.searchParams.set('access_type', 'offline')

  const response = NextResponse.redirect(googleAuthUrl.toString())
  response.cookies.set('hope_google_oauth', signedStateToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 600,
    path: '/',
  })

  return response
}
