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
import { sendEmail } from '@/lib/services/email.service'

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
      // FLOW 1: REGISTER PATH B (Google Sign-In Continue)
      // ========================================================================
      if (flow === 'register') {
        // Decision — If exist and already active? Acc already exists error
        if (profile && profile.status === 'active') {
          await supabase.auth.signOut()
          return NextResponse.redirect(
            `${origin}/auth/login?error=${encodeURIComponent(
              'An active account with this Google email already exists. Please sign in instead.'
            )}`
          )
        }

        // Provision app_user profile if it doesn't already exist
        if (!profile) {
          const metadata = data.user.user_metadata || {}
          const fullName = metadata.full_name || metadata.name || ''
          const nameParts = fullName.split(' ')
          const firstName = metadata.first_name || nameParts[0] || 'Google'
          const lastName = metadata.last_name || nameParts.slice(1).join(' ') || 'User'

          await supabase.from('app_user').insert({
            id: data.user.id,
            email: data.user.email ?? '',
            firstname: firstName,
            lastname: lastName,
            role: 'user',
            status: 'pending',
          })

          // Dispatch confirmation notice to the Google email address via Google Gmail SMTP
          if (data.user.email) {
            sendEmail({
              to: data.user.email,
              subject: 'Hope, Inc. ERP — Registration Received (Pending Approval)',
              html: `
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; background: #ffffff;">
                  <h2 style="color: #1C2A1E; margin-top: 0;">Registration Received</h2>
                  <p style="color: #4b5563; font-size: 14px; line-height: 1.6;">Hello <strong>${firstName}</strong>,</p>
                  <p style="color: #4b5563; font-size: 14px; line-height: 1.6;">Your registration for Hope, Inc. ERP using Google (${data.user.email}) has been received.</p>
                  <p style="color: #4b5563; font-size: 14px; line-height: 1.6;">Your account status is currently <strong>Pending Administrator Approval</strong>. An administrator will review your account and grant operational module rights before you can perform business operations.</p>
                  <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
                  <p style="color: #9ca3af; font-size: 11px; margin-bottom: 0;">Hope, Inc. ERP &bull; Internal Operations</p>
                </div>
              `,
            }).catch((err) => console.error('[OAuth Callback] Email dispatch failed:', err))
          }
        }

        // Sign out temporary session so user logs in cleanly through the Login flow
        await supabase.auth.signOut()

        // Redirect to login with clear notification that registration was successful and pending approval
        return NextResponse.redirect(
          `${origin}/auth/login?message=${encodeURIComponent(
            'Registration successful! Your account is pending administrator approval before operational access is granted.'
          )}`
        )
      }
    }
  }

  return NextResponse.redirect(
    `${origin}/auth/login?error=${encodeURIComponent('Authentication callback verification failed.')}`
  )
}
