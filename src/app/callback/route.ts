// ============================================================================
// OAUTH CALLBACK ROUTE HANDLER
// Refactored per Clarified Logic Flows:
//   - Flow 1 (Register Path B - Google):
//       * Choose Google account
//       * Decision: If exist? Yes: Error (account already exists)
//       * Decision: If not exist: Provision account with status 'pending' -> Redirect to login
//   - Flow 2 (Login Path B - Google):
//       * Choose Google account
//       * Decision: If exist? No: Error (need to register first)
//       * Decision: If exist? Yes: Proceed to dashboard [pending state initially if unapproved]
// ============================================================================
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/dashboard'
  const flow = searchParams.get('flow') ?? 'login'

  if (code) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error && data.user) {
      // 1. Password reset / recovery redirect
      if (next.includes('/auth/set-password') || next.includes('/auth/reset-password')) {
        return NextResponse.redirect(`${origin}${next}`)
      }

      // 2. Query matching profile in public.app_user
      const { data: profile } = await supabase
        .from('app_user')
        .select('id, status, role')
        .eq('id', data.user.id)
        .maybeSingle()

      // ========================================================================
      // FLOW 2: LOGIN PATH B (Continue with Google)
      // ========================================================================
      if (flow !== 'register') {
        // Decision — If exist? No: error, need to register
        if (!profile) {
          await supabase.auth.signOut()
          return NextResponse.redirect(
            `${origin}/auth/login?error=${encodeURIComponent(
              'No account found with this Google email. Please register first.'
            )}`
          )
        }

        // Detect if this account was just created by OAuth during this login attempt
        // (meaning they clicked login without having registered first)
        const isNewlyCreated =
          data.user.created_at &&
          Date.now() - new Date(data.user.created_at).getTime() < 30000

        if (isNewlyCreated && profile.status === 'pending') {
          // Remove the auto-provisioned row and reject login
          await supabase.from('app_user').delete().eq('id', data.user.id)
          await supabase.auth.signOut()
          return NextResponse.redirect(
            `${origin}/auth/login?error=${encodeURIComponent(
              'No account found with this Google email. Please register first.'
            )}`
          )
        }

        // Blocked check
        if (profile.status === 'blocked') {
          await supabase.auth.signOut()
          return NextResponse.redirect(
            `${origin}/auth/login?error=${encodeURIComponent(
              'Your account has been blocked by an administrator. Please contact system support.'
            )}`
          )
        }

        // Decision — If exist? Yes: Proceed dashboard [pending state initially]
        // Note: For pending accounts, we DO NOT kick them out to login with an error;
        // they land on the dashboard which displays their pending approval banner.
        return NextResponse.redirect(`${origin}${next}`)
      }

      // ========================================================================
      // FLOW 1: REGISTER PATH B (Legacy redirect guard — registration now uses
      // /auth/google-register-callback so OTP verification runs before DB insert)
      // ========================================================================
      if (flow === 'register') {
        await supabase.auth.signOut()
        return NextResponse.redirect(`${origin}/auth/register`)
      }
    }
  }

  return NextResponse.redirect(
    `${origin}/auth/login?error=${encodeURIComponent('Authentication callback verification failed.')}`
  )
}
