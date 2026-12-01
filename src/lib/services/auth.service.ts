// ============================================================================
// AUTHENTICATION SERVICE
// Refactored per Clarified Logic Flows:
//   1. Register:
//      - Path A: Real email domain check, account existence check, password matching,
//                account creation with 'pending' status.
//      - Path B: Google Sign-in registration handling.
//   2. Login:
//      - Path A: Verify email & password credentials. If correct, proceed to
//                dashboard (including [pending state] for unapproved accounts).
//      - Path B: Google Sign-in login. Checks if account exists.
//   3. Reset (Forgot Password):
//      - Checks if email exists -> sends 6-digit OTP -> verifies OTP -> changes password.
//   4. Set Pass (When Logged In):
//      - Verifies past password; if incorrect, allows navigation to recovery;
//        if correct, updates password.
// ============================================================================
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'
import {
  LoginInput,
  RegisterInput,
  ForgotPasswordInput,
} from '@/lib/validations/auth.schema'

export const ROLE_PRESETS: Record<
  string,
  { label: string; role: 'user' | 'admin' | 'superadmin'; rights: string[] }
> = {
  USER: {
    label: 'Standard User (Read-Only)',
    role: 'user',
    rights: ['CUST_VIEW', 'EMP_VIEW', 'PROD_VIEW', 'SALE_VIEW', 'PAY_VIEW'],
  },
  HR_ADMIN: {
    label: 'HR Admin',
    role: 'user',
    rights: [
      'DEPT_VIEW', 'DEPT_ADD', 'DEPT_EDIT', 'DEPT_DEL',
      'JOB_VIEW', 'JOB_ADD', 'JOB_EDIT', 'JOB_DEL',
      'EMP_VIEW', 'EMP_ADD', 'EMP_EDIT', 'EMP_DEL',
      'JHIST_VIEW', 'JHIST_ADD', 'JHIST_EDIT', 'JHIST_DEL',
      'REP_ACTEMP', 'REP_ALLEMP', 'REP_JOBHIST',
    ],
  },
  CUST_ADMIN: {
    label: 'Customer Admin',
    role: 'user',
    rights: [
      'CUST_VIEW', 'CUST_ADD', 'CUST_EDIT', 'CUST_DEL',
      'REP_TOPCUST',
    ],
  },
  PROD_ADMIN: {
    label: 'Product Admin',
    role: 'user',
    rights: [
      'PROD_VIEW', 'PROD_ADD', 'PROD_EDIT', 'PROD_DEL',
      'PRICE_VIEW', 'PRICE_ADD', 'PRICE_EDIT', 'PRICE_DEL',
      'REP_PRODMASTER', 'REP_TOPPROD',
    ],
  },
  SALES_ADMIN: {
    label: 'Sales & Payments Admin',
    role: 'user',
    rights: [
      'CUST_VIEW', 'EMP_VIEW', 'PROD_VIEW', 'PRICE_VIEW',
      'SALE_VIEW', 'SALE_ADD', 'SALE_EDIT', 'SALE_DEL',
      'SDTL_VIEW', 'SDTL_ADD', 'SDTL_EDIT', 'SDTL_DEL',
      'PAY_VIEW', 'PAY_ADD', 'PAY_EDIT', 'PAY_DEL',
      'REP_TOPSALES', 'REP_TOPCUST',
    ],
  },
  ADMIN: {
    label: 'System Admin',
    role: 'admin',
    rights: [],
  },
  SUPERADMIN: {
    label: 'Superadmin (Full Access)',
    role: 'superadmin',
    rights: [],
  },
}

// ============================================================================
// FLOW 2 — LOGIN (Path A: Input Email & Password)
// Decision: Correct inputs?
//   - No: Invalid email or password error (or unregistered account)
//   - Yes: Proceed to dashboard [pending state if status == 'pending']
// ============================================================================
export async function authenticateUserCredentials(input: LoginInput) {
  const supabase = await createClient()
  const trimmedEmail = input.email.trim().toLowerCase()

  // 1. Authenticate credentials directly with Supabase Auth
  const { data, error } = await supabase.auth.signInWithPassword({
    email: trimmedEmail,
    password: input.password,
  })

  if (error) {
    // If sign in fails, check whether the account actually exists in the database
    // using the SECURITY DEFINER RPC check_email_status to provide the correct error message
    let accountExists = false
    try {
      const { data: statusData } = await supabase.rpc('check_email_status', {
        p_email: trimmedEmail,
      })
      if (statusData && statusData.length > 0 && statusData[0].exists_in_auth) {
        accountExists = true
      }
    } catch {
      // Fallback if RPC encounters any transient issue
    }

    if (!accountExists) {
      throw new Error('No registered account found with this email. Please register first.')
    }

    throw new Error('Invalid email or password.')
  }

  // 2. Load user profile from public.app_user (session is now authenticated, satisfying RLS)
  let { data: profile, error: profileError } = await supabase
    .from('app_user')
    .select('id, role, status, email, firstname, lastname')
    .eq('id', data.user.id)
    .maybeSingle()

  // Self-heal / provision profile if missing in public.app_user (e.g. superadmin seeded or direct auth user)
  if (!profile) {
    const meta = data.user.user_metadata || {}
    const isSuper = trimmedEmail.includes('superadmin') || trimmedEmail === 'superadmin@hope.com'
    const { data: createdProfile } = await supabase
      .from('app_user')
      .upsert(
        {
          id: data.user.id,
          email: data.user.email ?? trimmedEmail,
          firstname: meta.firstname || meta.first_name || (isSuper ? 'System' : 'User'),
          lastname: meta.lastname || meta.last_name || (isSuper ? 'Superadmin' : 'Member'),
          role: (isSuper ? 'superadmin' : 'user') as 'user' | 'admin' | 'superadmin',
          status: (isSuper ? 'active' : 'pending') as 'pending' | 'active' | 'blocked',
        },
        { onConflict: 'id' }
      )
      .select('id, role, status, email, firstname, lastname')
      .single()

    profile = createdProfile
  }

  if (!profile) {
    throw new Error('Failed to load user profile.')
  }

  // Blocked accounts are immediately denied and signed out
  if (profile.status === 'blocked') {
    await supabase.auth.signOut()
    throw new Error('Your account has been blocked by an administrator. Please contact system support.')
  }

  // NOTE [CLARIFIED LOGIC]: If profile.status === 'pending', we DO NOT throw an error!
  // Instead, the user is authenticated and proceeds to the dashboard in [pending state]!
  return {
    user: data.user,
    profile,
    isPending: profile.status === 'pending',
  }
}

// ============================================================================
// FLOW 1 & 2 — GOOGLE OAUTH
// Mode: 'login' | 'register'
// ============================================================================
export async function signInWithGoogle(origin: string, mode: 'login' | 'register' = 'login') {
  const supabase = await createClient()

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${origin}/auth/callback?flow=${mode}`,
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
      },
    },
  })

  if (error) throw new Error(error.message)
  return data.url
}

/**
 * Builds a direct Google OAuth 2.0 authorization URL for registration.
 * Bypasses Supabase Auth during the OAuth step so nothing is written to
 * Supabase (auth.users or public.app_user) until Email OTP is verified.
 */
export function buildGoogleRegisterAuthUrl(origin: string, state: string): string {
  const clientId = process.env.GOOGLE_CLIENT_ID
  if (!clientId) {
    throw new Error('Google registration is not configured (missing GOOGLE_CLIENT_ID).')
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${origin}/auth/google-register-callback`,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'select_account',
    state,
  })

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
}

/**
 * Exchanges a Google OAuth authorization code for verified user profile details
 * without creating any Supabase user record.
 */
export async function exchangeGoogleRegisterCode(
  code: string,
  origin: string
): Promise<{ email: string; firstName: string; lastName: string }> {
  const clientId = process.env.GOOGLE_CLIENT_ID
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    throw new Error('Google registration is not configured (missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET).')
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: `${origin}/auth/google-register-callback`,
      grant_type: 'authorization_code',
    }),
  })

  if (!tokenRes.ok) {
    throw new Error('Failed to exchange Google authorization code.')
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string }
  if (!tokenData.access_token) {
    throw new Error('Google token response did not include an access token.')
  }

  const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  })

  if (!userInfoRes.ok) {
    throw new Error('Failed to fetch Google account profile.')
  }

  const profile = (await userInfoRes.json()) as {
    email?: string
    email_verified?: boolean
    given_name?: string
    family_name?: string
    name?: string
  }

  if (!profile.email || profile.email_verified === false) {
    throw new Error('Google account does not have a verified email address.')
  }

  const nameParts = (profile.name || '').trim().split(/\s+/).filter(Boolean)
  const firstName = profile.given_name?.trim() || nameParts[0] || 'Google'
  const lastName = profile.family_name?.trim() || nameParts.slice(1).join(' ') || 'User'

  return {
    email: profile.email.trim().toLowerCase(),
    firstName,
    lastName,
  }
}

export async function exchangeAuthCode(code: string) {
  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) throw new Error(error.message)
}

// ============================================================================
// FLOW 1 — REGISTER (Path A: Input Needed Fields)
// Decision checks:
//   - Real email: Validated via Zod realEmailSchema in actions
//   - Account exist? If yes -> error
//   - Pass confirm correct? If yes -> account made in 'pending' status -> proceed to login
// ============================================================================
export async function registerUser(input: RegisterInput, origin: string) {
  const supabase = await createClient()

  // Decision — Account exist?
  const { data: existingUser } = await supabase
    .from('app_user')
    .select('id, email, status')
    .eq('email', input.email)
    .maybeSingle()

  if (existingUser) {
    throw new Error('An account with this email address already exists. Please sign in instead.')
  }

  // Create authentication user in Supabase Auth (server-side bcrypt hash)
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: {
        first_name: input.firstName,
        last_name: input.lastName,
      },
    },
  })

  if (error) throw new Error(error.message)
  return data
}

// ============================================================================
// FLOW 3 — RESET (FORGOT PASS)
// 1. Check if email exists in database
// 2. Dispatch 6-digit OTP / recovery link
// ============================================================================
export async function checkEmailExists(email: string): Promise<boolean> {
  const supabase = await createClient()
  try {
    const { data } = await supabase.rpc('check_email_status', {
      p_email: email.trim().toLowerCase(),
    })
    return Boolean(data && data.length > 0 && data[0].exists_in_auth)
  } catch {
    return false
  }
}

export async function requestPasswordReset(input: ForgotPasswordInput, origin: string) {
  const supabase = await createClient()

  // Decision — Exist email?
  const exists = await checkEmailExists(input.email)
  if (!exists) {
    throw new Error('No account found with that email address. Please verify your email or register.')
  }

  const { error } = await supabase.auth.resetPasswordForEmail(input.email, {
    redirectTo: `${origin}/auth/reset-password?step=update`,
  })

  if (error) throw new Error(error.message)
  return { success: true }
}

export const sendPasswordResetEmail = requestPasswordReset

// ============================================================================
// FLOW 3 & 4 — UPDATE / SET PASSWORD
// Updates password in Supabase Auth
// ============================================================================
export async function updatePassword(newPassword: string) {
  const supabase = await createClient()

  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  })

  if (error) throw new Error(error.message)
  return { success: true }
}

// ============================================================================
// FLOW 4 — SET PASS (WHEN LOGGED IN)
// Requirement: Input past password -> Decision: Correct?
// Re-authenticates the current user session against their past password
// ============================================================================
export async function verifyCurrentPassword(email: string, pastPassword: string): Promise<boolean> {
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: pastPassword,
  })

  return !error
}

// Revoke user session (Sign out)
export async function revokeUserSession() {
  const supabase = await createClient()
  const { error } = await supabase.auth.signOut()
  if (error) throw new Error(error.message)
}

export async function logoutUser() {
  await revokeUserSession()
}

// ============================================================================
// AUTHENTICATED USER CONTEXT (Cached per request)
// ============================================================================
export const getCurrentAuthUserContext = cache(async () => {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) return null

  const [{ data: profile }, { data: modules }, { data: rights }] = await Promise.all([
    supabase
      .from('app_user')
      .select('id, email, firstname, lastname, role, status, created_at')
      .eq('id', user.id)
      .single(),
    supabase.from('user_module').select('module_code').eq('user_id', user.id),
    supabase.from('user_right').select('right_code').eq('user_id', user.id),
  ])

  const actualRole = profile?.role ?? 'user'
  const cookieStore = await cookies()
  const previewPreset = cookieStore.get('hope_preview_role')?.value ?? 'ACTUAL'

  // Detect whether account has an email password credential attached
  const providers = (user.app_metadata?.providers as string[] | undefined) ?? []
  const hasGoogleOAuth =
    providers.includes('google') ||
    Boolean(user.identities?.some((id) => id.provider === 'google'))

  // Check database password status accurately via SECURITY DEFINER RPC
  let hasPassword = false
  try {
    const { data: hasPwRes } = await supabase.rpc('user_has_password', {
      p_user_id: user.id,
    })
    hasPassword = Boolean(hasPwRes)
  } catch {
    hasPassword =
      providers.includes('email') ||
      Boolean(user.identities?.some((id) => id.provider === 'email'))
  }

  if (previewPreset !== 'ACTUAL' && ROLE_PRESETS[previewPreset] && profile) {
    const preset = ROLE_PRESETS[previewPreset]
    return {
      user,
      profile: {
        ...profile,
        role: preset.role,
      },
      actualRole,
      previewPreset,
      modules: modules?.map((m) => m.module_code) ?? [],
      rights: preset.rights,
      hasPassword,
      hasGoogleOAuth,
    }
  }

  return {
    user,
    profile,
    actualRole,
    previewPreset: 'ACTUAL',
    modules: modules?.map((m) => m.module_code) ?? [],
    rights: rights?.map((r) => r.right_code) ?? [],
    hasPassword,
    hasGoogleOAuth,
  }
})

// ============================================================================
// PERMISSION & ROLE GUARDS
// Enforces server-side security per Copilot Instructions §5
// ============================================================================
export async function requireRight(rightCode: string) {
  const ctx = await getCurrentAuthUserContext()
  if (!ctx || !ctx.user) {
    throw new Error('Authentication required. Please sign in to proceed.')
  }
  if (ctx.profile?.status === 'blocked') {
    throw new Error('Your account is blocked. Access denied.')
  }
  // Pending accounts are restricted from subsystem operations until approved by an admin
  if (ctx.profile?.status === 'pending') {
    throw new Error('Your account is in a pending approval state. An administrator must activate your account.')
  }
  const role = ctx.profile?.role
  if (role === 'admin' || role === 'superadmin') {
    return ctx
  }
  if (!ctx.rights.includes(rightCode)) {
    throw new Error(`Permission denied: Missing required permission right "${rightCode}".`)
  }
  return ctx
}

export async function requireRole(allowedRoles: ('user' | 'admin' | 'superadmin')[]) {
  const ctx = await getCurrentAuthUserContext()
  if (!ctx || !ctx.user) {
    throw new Error('Authentication required. Please sign in to proceed.')
  }
  if (ctx.profile?.status === 'blocked') {
    throw new Error('Your account is blocked. Access denied.')
  }
  // Pending accounts are restricted from privileged role operations
  if (ctx.profile?.status === 'pending') {
    throw new Error('Your account is in a pending approval state. An administrator must activate your account.')
  }
  const role = ctx.profile?.role as 'user' | 'admin' | 'superadmin' | undefined
  if (!role || !allowedRoles.includes(role)) {
    throw new Error(`Access restricted to [${allowedRoles.join(', ')}]. Current role: ${role ?? 'none'}.`)
  }
  return ctx
}
