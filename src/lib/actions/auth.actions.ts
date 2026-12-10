// ============================================================================
// AUTHENTICATION SERVER ACTIONS
// Refactored per Clarified Logic Flows (w/o Captcha):
//   1. Register:
//      - Path A: Input needed fields -> Real email check -> Account exist check ->
//                Pass confirm correct -> Pass set -> Proceed to login
//      - Path B: Google Sign-in continue -> Check exist -> Email OTP verification -> Proceed to login
//   2. Login:
//      - Path A: Input email & pass -> Correct inputs check -> Proceed dashboard [pending state]
//      - Path B: Continue Google -> Check exist -> Proceed dashboard [pending state]
//   3. Reset (Forget Pass):
//      - Click forget pass -> Input email -> Exist check -> Give OTP code via email ->
//        Correct OTP check -> Change pass & confirm match -> Proceed to login page
//   4. Set Pass (When Logged In):
//      - Input past password -> Correct check -> If No: show error & link to forgot pass;
//        If Yes: proceed to set new password
// ============================================================================
'use server'

import { headers, cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { sendOtpEmail } from '@/lib/services/email.service'
import { resolveOriginFromHeaders } from '@/lib/utils/origin'
import {
  generateNumericOtp,
  encodePendingRegistration,
  decodePendingRegistration,
  encodePendingReset,
  decodePendingReset,
  encodeResetVerified,
  decodeResetVerified,
  encodePendingPasswordRemoval,
  decodePendingPasswordRemoval,
} from '@/lib/services/otp.service'
import {
  loginSchema,
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  setPasswordSchema,
  changePasswordSchema,
  verifyOtpSchema,
  realEmailSchema,
  LoginInput,
  RegisterInput,
  ForgotPasswordInput,
  ResetPasswordInput,
  SetPasswordInput,
} from '@/lib/validations/auth.schema'
import {
  authenticateUserCredentials,
  registerUser,
  signInWithGoogle,
  exchangeAuthCode,
  sendPasswordResetEmail,
  updatePassword,
  revokeUserSession,
  getCurrentAuthUserContext,
  checkEmailExists,
  verifyCurrentPassword,
} from '@/lib/services/auth.service'

async function getOrigin() {
  const headersList = await headers()
  return resolveOriginFromHeaders(headersList)
}

// ============================================================================
// FLOW 1: REGISTER ACTIONS (w/o Captcha)
// ============================================================================

/**
 * Path A: Register with direct input fields
 * - Decision: Real email? (Enforced via registerSchema)
 * - Decision: Account exist? (Checked against app_user)
 * - Decision: Pass confirm correct? (Enforced via registerSchema)
 * - Pass set -> Account created in 'pending' status -> Proceed to login
 */
export async function registerAction(formData: RegisterInput) {
  // Decision — Real email & Pass confirm correct?
  const validation = registerSchema.safeParse(formData)
  if (!validation.success) {
    return {
      success: false,
      error: validation.error.issues[0]?.message || 'Validation failed. Please verify your inputs.',
      errors: validation.error.flatten().fieldErrors,
    }
  }

  try {
    const origin = await getOrigin()
    // Decision — Account exist? Handled inside registerUser
    await registerUser(validation.data, origin)
    return {
      success: true,
      message: 'Account registered successfully! Please proceed to sign in (account will be in pending approval state).',
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Registration failed'
    return { success: false, error: message }
  }
}

/**
 * Path A & B: Register with 6-digit Email OTP Verification
 * CRITICAL RULE: Does NOT create user in Supabase until OTP verification succeeds.
 */
export async function registerWithOtpAction(raw: {
  email: string
  password: string
  confirmPassword: string
  firstName: string
  lastName: string
}) {
  // 1. Validate real email & password match
  const parsed = registerSchema.safeParse(raw)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message }
  }

  const targetEmail = parsed.data.email.trim().toLowerCase()

  // 2. Check if account already exists using SECURITY DEFINER RPC
  const exists = await checkEmailExists(targetEmail)
  if (exists) {
    return {
      success: false,
      error: 'An account with this email address already exists. Please sign in instead.',
    }
  }

  // 3. Generate 6-digit OTP code
  const otp = generateNumericOtp()

  // 4. Send OTP code via email
  const emailRes = await sendOtpEmail({
    to: targetEmail,
    otp,
    type: 'signup',
    name: parsed.data.firstName,
  })

  if (!emailRes.success) {
    return {
      success: false,
      error: `Failed to deliver verification code: ${emailRes.error}`,
    }
  }

  // 5. Store pending registration data temporarily in encrypted HTTP-only cookie
  // (Zero database writes to Supabase at this point!)
  const token = encodePendingRegistration({
    email: targetEmail,
    password: parsed.data.password,
    firstName: parsed.data.firstName,
    lastName: parsed.data.lastName,
    otp,
    expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes
  })

  const cookieStore = await cookies()
  cookieStore.set('hope_pending_reg', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 600,
    path: '/',
  })

  return {
    success: true,
    message: 'A 6-digit verification code has been dispatched to your email (valid for 10 minutes).',
  }
}

/**
 * Verify 6-digit OTP for signup or recovery
 * Provisions user into Supabase ONLY upon successful OTP verification.
 */
export async function verifyOtpCodeAction(raw: {
  email: string
  token: string
  type: 'signup' | 'recovery'
}) {
  const parsed = verifyOtpSchema.safeParse(raw)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message }
  }

  const cookieStore = await cookies()
  const targetEmail = parsed.data.email.trim().toLowerCase()

  if (parsed.data.type === 'signup') {
    const cookie = cookieStore.get('hope_pending_reg')?.value
    if (!cookie) {
      return {
        success: false,
        error: 'No pending registration session found or code expired. Please register again.',
      }
    }

    const pending = decodePendingRegistration(cookie)
    if (!pending) {
      return {
        success: false,
        error: 'Invalid registration session. Please start registration again.',
      }
    }

    if (Date.now() > pending.expiresAt) {
      return {
        success: false,
        error: 'Verification code has expired. Please request a new code.',
      }
    }

    if (pending.email !== targetEmail) {
      return {
        success: false,
        error: 'Email does not match pending registration session.',
      }
    }

    if (pending.otp !== parsed.data.token.trim()) {
      return {
        success: false,
        error: 'Invalid 6-digit verification code. Please check and try again.',
      }
    }

    // --- OTP CONFIRMED: Provision Account in Supabase ---
    const supabase = await createClient()

    if (pending.mode === 'google_signup' && pending.idToken) {
      const { data: idSignInData, error: idSignInError } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: pending.idToken,
        nonce: pending.nonce,
      })

      if (idSignInError || !idSignInData.user) {
        return {
          success: false,
          error:
            idSignInError?.message ||
            'Google verification token expired. Please restart Google sign-up.',
        }
      }

      await supabase.from('app_user').upsert(
        {
          id: idSignInData.user.id,
          email: pending.email,
          firstname: pending.firstName,
          lastname: pending.lastName,
          role: 'user',
          status: 'pending',
        },
        { onConflict: 'id' }
      )

      // Sign out so user proceeds cleanly through Login as an initial pending user
      await supabase.auth.signOut()
    } else {
      const serviceClient = createServiceClient()
      // Create auth user without triggering otp_verified / email_confirm on INSERT,
      // then confirm email and upsert public.app_user explicitly so any DB error surfaces clearly.
      const { data: createdUser, error: createError } = await serviceClient.auth.admin.createUser({
        email: pending.email,
        password: pending.password,
        email_confirm: false,
        user_metadata: {
          firstname: pending.firstName,
          lastname: pending.lastName,
          first_name: pending.firstName,
          last_name: pending.lastName,
        },
      })

      if (createError) {
        const msg = createError.message.toLowerCase()
        if (msg.includes('already') || msg.includes('exists') || msg.includes('registered')) {
          return {
            success: false,
            error: 'An account with this email already exists. Please sign in instead.',
          }
        }
        return { success: false, error: createError.message }
      }

      if (!createdUser.user) {
        return { success: false, error: 'Failed to create user account.' }
      }

      // Provision auth.users email_confirmed_at + public.app_user via SECURITY DEFINER RPC
      // (confirm_verified_app_user runs as postgres, avoiding service_role table-grant issues).
      type ConfirmVerifiedAppUserRpc = {
        rpc: (
          fn: 'confirm_verified_app_user',
          args: {
            p_user_id: string
            p_email: string
            p_firstname: string
            p_lastname: string
            p_clear_password: boolean
          }
        ) => Promise<{ data: boolean | null; error: { message: string } | null }>
      }

      const { data: confirmed, error: confirmRpcError } = await (
        serviceClient as unknown as ConfirmVerifiedAppUserRpc
      ).rpc('confirm_verified_app_user', {
        p_user_id: createdUser.user.id,
        p_email: pending.email,
        p_firstname: pending.firstName,
        p_lastname: pending.lastName,
        p_clear_password: false,
      })

      if (confirmRpcError || !confirmed) {
        await serviceClient.auth.admin.deleteUser(createdUser.user.id).catch(() => {})
        return {
          success: false,
          error: `Profile provisioning failed: ${confirmRpcError?.message || 'Unable to confirm verified user.'}`,
        }
      }
    }

    // Clean up temporary registration cookie
    cookieStore.delete('hope_pending_reg')
    return { success: true }
  }

  if (parsed.data.type === 'recovery') {
    const cookie = cookieStore.get('hope_pending_reset')?.value
    if (!cookie) {
      return {
        success: false,
        error: 'No password recovery request found or code expired. Please request a new code.',
      }
    }

    const pending = decodePendingReset(cookie)
    if (!pending) {
      return {
        success: false,
        error: 'Invalid recovery session. Please request a new code.',
      }
    }

    if (Date.now() > pending.expiresAt) {
      return {
        success: false,
        error: 'Verification code has expired. Please request a new code.',
      }
    }

    if (pending.email !== targetEmail) {
      return {
        success: false,
        error: 'Email does not match recovery request.',
      }
    }

    if (pending.otp !== parsed.data.token.trim()) {
      return {
        success: false,
        error: 'Invalid 6-digit OTP code. Please check and try again.',
      }
    }

    // OTP Verified: Store verified recovery cookie (valid for 15 minutes to set new password)
    const verifiedToken = encodeResetVerified(pending.email)
    cookieStore.set('hope_reset_verified', verifiedToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 900,
      path: '/',
    })

    cookieStore.delete('hope_pending_reset')
    return { success: true }
  }

  return { success: false, error: 'Unsupported verification type.' }
}

/**
 * Resend 6-digit OTP code via email
 */
export async function resendOtpAction(email: string, type: 'signup' | 'recovery') {
  const parsed = realEmailSchema.safeParse(email)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message }
  }

  const cookieStore = await cookies()
  const targetEmail = parsed.data.trim().toLowerCase()

  if (type === 'signup') {
    const cookie = cookieStore.get('hope_pending_reg')?.value
    if (!cookie) {
      return {
        success: false,
        error: 'No active registration session found. Please fill in registration details first.',
      }
    }

    const pending = decodePendingRegistration(cookie)
    if (!pending) {
      return {
        success: false,
        error: 'Invalid registration session. Please start registration again.',
      }
    }

    const newOtp = generateNumericOtp()
    const emailRes = await sendOtpEmail({
      to: pending.email,
      otp: newOtp,
      type: 'signup',
      name: pending.firstName,
    })

    if (!emailRes.success) {
      return {
        success: false,
        error: `Email delivery failed: ${emailRes.error}`,
      }
    }

    const updatedToken = encodePendingRegistration({
      ...pending,
      otp: newOtp,
      expiresAt: Date.now() + 10 * 60 * 1000,
    })

    cookieStore.set('hope_pending_reg', updatedToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 600,
      path: '/',
    })

    return {
      success: true,
      message: 'A fresh 6-digit verification code has been dispatched to your email (valid for 10 minutes).',
    }
  } else {
    // Recovery
    const exists = await checkEmailExists(targetEmail)
    if (!exists) {
      return {
        success: false,
        error: 'No registered account found with this email. Please register first.',
      }
    }

    const newOtp = generateNumericOtp()
    const emailRes = await sendOtpEmail({
      to: targetEmail,
      otp: newOtp,
      type: 'recovery',
    })

    if (!emailRes.success) {
      return {
        success: false,
        error: `Email delivery failed: ${emailRes.error}`,
      }
    }

    const token = encodePendingReset({
      email: targetEmail,
      otp: newOtp,
      expiresAt: Date.now() + 10 * 60 * 1000,
    })

    cookieStore.set('hope_pending_reset', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 600,
      path: '/',
    })

    return {
      success: true,
      message: 'A fresh 6-digit verification code has been dispatched to your email (valid for 10 minutes).',
    }
  }
}

// ============================================================================
// FLOW 2: LOGIN ACTIONS
// ============================================================================

/**
 * Path A: Input Email & Password
 * - Decision: Correct inputs?
 *   - No: Invalid email or password error
 *   - Yes: Proceed to dashboard [pending state if unapproved]
 */
export async function loginAction(formData: LoginInput) {
  const validation = loginSchema.safeParse(formData)
  if (!validation.success) {
    return {
      success: false,
      error: 'Please enter a valid email and password.',
      errors: validation.error.flatten().fieldErrors,
    }
  }

  try {
    // Decision — Correct inputs?
    await authenticateUserCredentials(validation.data)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Invalid email or password.'
    return { success: false, error: message }
  }

  // Decision — Correct inputs? Yes: Proceed dashboard [pending state]
  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

/**
 * Logout action — terminate session and redirect to landing
 */
export async function logoutAction() {
  await revokeUserSession()
  revalidatePath('/', 'layout')
  redirect('/')
}

export async function getSessionAction() {
  return await getCurrentAuthUserContext()
}

// ============================================================================
// FLOW 1 & 2: GOOGLE OAUTH
// ============================================================================

/**
 * Initiate Google Sign-In
 * mode = 'login' (Path B of Login: error if not registered)
 * mode = 'register' (Path B of Register: error if already exists)
 */
export async function signInWithGoogleAction(mode: 'login' | 'register' = 'login') {
  const clientId =
    process.env.CLIENT_ID?.trim() || process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret =
    process.env.CLIENT_SECRET?.trim() || process.env.GOOGLE_CLIENT_SECRET?.trim()

  // Prefer direct Google OAuth route so Google displays the app's own website domain
  // instead of <project>.supabase.co, and strictly gates registration through Nodemailer OTP.
  // Return the URL for a top-level browser navigation instead of calling redirect() from a
  // Server Action, which triggers an RSC fetch() that fails CORS on external OAuth redirects.
  if (clientId && clientSecret) {
    return { success: true as const, redirectUrl: `/api/auth/google?flow=${mode}` }
  }

  try {
    const origin = await getOrigin()
    const redirectUrl = await signInWithGoogle(origin, mode)
    if (redirectUrl) {
      return { success: true as const, redirectUrl }
    }
    return {
      success: false as const,
      error: 'Google authentication did not return a redirect URL.',
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Google authentication failed.'
    return { success: false as const, error: message }
  }
}

export async function handleGoogleCallbackAction(code: string, next = '/dashboard') {
  try {
    await exchangeAuthCode(code)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'OAuth exchange failed.'
    return { success: false, error: message }
  }

  revalidatePath('/', 'layout')
  redirect(next)
}

// ============================================================================
// FLOW 3: RESET (FORGET PASS) ACTIONS
// ============================================================================

/**
 * Step 1: Input email & verify existence, then dispatch OTP via email
 * - Decision: Exist email?
 *   - No: Return error
 *   - Yes: Dispatch 6-digit OTP code via email
 */
export async function requestPasswordResetOtpAction(email: string) {
  const parsed = realEmailSchema.safeParse(email)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Enter a valid email address.' }
  }

  const targetEmail = parsed.data.trim().toLowerCase()

  // Decision — Exist email? (Checked using SECURITY DEFINER RPC)
  const exists = await checkEmailExists(targetEmail)
  if (!exists) {
    return {
      success: false,
      error: 'No registered account found with this email address. Please register first.',
    }
  }

  // Generate 6-digit OTP
  const otp = generateNumericOtp()

  // Dispatch OTP email via email
  const emailRes = await sendOtpEmail({
    to: targetEmail,
    otp,
    type: 'recovery',
  })

  if (!emailRes.success) {
    return {
      success: false,
      error: `Failed to deliver recovery code: ${emailRes.error}`,
    }
  }

  // Store recovery state in encrypted/signed HTTP-only cookie
  const token = encodePendingReset({
    email: targetEmail,
    otp,
    expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes
  })

  const cookieStore = await cookies()
  cookieStore.set('hope_pending_reset', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 600,
    path: '/',
  })

  return {
    success: true,
    message: 'A 6-digit password reset OTP has been dispatched to your email (valid for 10 minutes).',
  }
}

/**
 * Step 2 & 3: Verify OTP + Change Pass & Confirm Pass
 * - Decision: Correct OTP?
 * - Decision: Correct / match?
 * - Pass changed -> Proceed to login page
 */
export async function resetPasswordWithOtpAction(raw: {
  email: string
  token: string
  password: string
  confirmPassword: string
}) {
  // 1. Verify Pass confirm match & password rules
  const passValidation = resetPasswordSchema.safeParse({
    password: raw.password,
    confirmPassword: raw.confirmPassword,
  })
  if (!passValidation.success) {
    return { success: false, error: passValidation.error.issues[0]?.message || 'Passwords do not match.' }
  }

  const supabase = await createClient()

  // 2. Decision — Correct OTP?
  const { error: otpError } = await supabase.auth.verifyOtp({
    email: raw.email,
    token: raw.token,
    type: 'recovery',
  })

  if (otpError) {
    return { success: false, error: 'Invalid or expired 6-digit OTP code. Please check and retry.' }
  }

  // 3. Update password in Supabase Auth
  const { error: updateError } = await supabase.auth.updateUser({
    password: raw.password,
  })

  if (updateError) {
    return { success: false, error: updateError.message }
  }

  // Sign out recovery session so user signs in cleanly with their new password
  await supabase.auth.signOut()

  return {
    success: true,
    message: 'Password changed successfully! Proceeding to login page...',
  }
}

/**
 * Legacy link-based reset fallback
 */
export async function requestPasswordResetAction(formData: ForgotPasswordInput) {
  const validation = forgotPasswordSchema.safeParse(formData)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    const origin = await getOrigin()
    await sendPasswordResetEmail(validation.data, origin)
    return {
      success: true,
      message: 'Password reset link has been dispatched to your email.',
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to request reset link'
    return { success: false, error: message }
  }
}

export async function resetPasswordAction(formData: ResetPasswordInput) {
  const validation = resetPasswordSchema.safeParse(formData)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await updatePassword(validation.data.password)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Password reset failed'
    return { success: false, error: message }
  }

  revalidatePath('/', 'layout')
  redirect('/auth/login?message=Password updated successfully')
}

/**
 * Server action to update user password without redirect (for reset-password wizard)
 */
export async function updatePasswordAction(newPassword: string) {
  try {
    const cookieStore = await cookies()
    const verifiedCookie = cookieStore.get('hope_reset_verified')?.value
    const verified = verifiedCookie ? decodeResetVerified(verifiedCookie) : null

    if (verified?.email) {
      const serviceClient = createServiceClient()
      const { data: updated, error: rpcError } = await serviceClient.rpc('reset_user_password', {
        p_email: verified.email,
        p_new_password: newPassword,
      })

      if (rpcError || !updated) {
        throw new Error(rpcError?.message || 'Failed to update user password.')
      }

      cookieStore.delete('hope_reset_verified')
      // Sign out any existing session so redirecting to /auth/login is not bounced by middleware
      const supabase = await createClient()
      await supabase.auth.signOut()
      return { success: true }
    }

    // Fallback to active session password update (e.g. from settings manager or recovery link)
    await updatePassword(newPassword)
    const supabase = await createClient()
    await supabase.auth.signOut()
    return { success: true }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update password'
    return { success: false, error: message }
  }
}

export async function setPasswordAction(formData: SetPasswordInput) {
  const validation = setPasswordSchema.safeParse(formData)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await updatePassword(validation.data.password)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to set password'
    return { success: false, error: message }
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

/**
 * Set initial password for users who registered via Google OAuth without a password
 */
export async function attachPasswordForGoogleUserAction(formData: {
  password: string
  confirmPassword: string
}) {
  const validation = setPasswordSchema.safeParse(formData)
  if (!validation.success) {
    return {
      success: false,
      error: validation.error.issues[0]?.message || 'Invalid password.',
      errors: validation.error.flatten().fieldErrors,
    }
  }

  try {
    const ctx = await getCurrentAuthUserContext()
    if (!ctx?.user) {
      return { success: false, error: 'Authentication required to set password.' }
    }

    await updatePassword(validation.data.password)
    revalidatePath('/dashboard/settings')
    return {
      success: true,
      message: 'Password successfully created! You can now sign in using Google OR your email and password.',
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to set password.'
    return { success: false, error: message }
  }
}

// ============================================================================
// FLOW 4: SET PASS (WHEN LOGGED IN)
// Requirement:
// - Input past password
// - Decision — Correct?
//   - No: Error, show forget pass -> Proceed to forget password page logic flow
//   - Yes: Proceed, set new pass & confirm
// ============================================================================
export async function updateCurrentUserPasswordAction(formData: {
  currentPassword?: string
  password: string
  confirmPassword?: string
}) {
  const validation = changePasswordSchema.safeParse(formData)
  if (!validation.success) {
    const errorMsg = validation.error.issues[0]?.message || 'Invalid password input.'
    return { success: false, error: errorMsg, errors: validation.error.flatten().fieldErrors }
  }

  try {
    const ctx = await getCurrentAuthUserContext()
    if (!ctx?.user?.email) {
      return { success: false, error: 'Authentication required to update password.' }
    }

    // Decision — Input past password correct?
    const isPastPasswordCorrect = await verifyCurrentPassword(
      ctx.user.email,
      validation.data.currentPassword
    )

    if (!isPastPasswordCorrect) {
      // Decision — Correct? No: error, show forget pass
      return {
        success: false,
        error: 'Current password is incorrect.',
        showForgotPassword: true,
      }
    }

    // Decision — Correct? Yes: Proceed, set new pass
    await updatePassword(validation.data.password)
    revalidatePath('/dashboard/settings')
    revalidatePath('/dashboard')
    return { success: true, message: 'Password updated successfully.' }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update password.'
    return { success: false, error: message }
  }
}

/**
 * Step 1 of OTP-verified password removal (Settings):
 * Dispatches a 6-digit OTP via Nodemailer to the signed-in user's email.
 */
export async function requestRemovePasswordOtpAction() {
  try {
    const ctx = await getCurrentAuthUserContext()
    if (!ctx?.user?.email) {
      return { success: false, error: 'User is not authenticated.' }
    }
    if (!ctx.hasGoogleOAuth) {
      return {
        success: false,
        error: 'Cannot remove password: Account does not have Google OAuth linked.',
      }
    }

    const otp = generateNumericOtp()
    const emailRes = await sendOtpEmail({
      to: ctx.user.email,
      otp,
      type: 'remove_password',
      name: ctx.profile?.firstname ?? undefined,
    })

    if (!emailRes.success) {
      return {
        success: false,
        error: `Failed to deliver verification code: ${emailRes.error}`,
      }
    }

    const token = encodePendingPasswordRemoval({
      userId: ctx.user.id,
      email: ctx.user.email.trim().toLowerCase(),
      otp,
      expiresAt: Date.now() + 10 * 60 * 1000,
    })

    const cookieStore = await cookies()
    cookieStore.set('hope_pending_pw_remove', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 600,
      path: '/',
    })

    return {
      success: true,
      message: `A 6-digit verification code has been sent to ${ctx.user.email}.`,
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to send verification code.'
    return { success: false, error: message }
  }
}

/**
 * Step 2 of OTP-verified password removal (Settings):
 * Verifies the 6-digit OTP before calling remove_user_password RPC.
 */
export async function confirmRemovePasswordWithOtpAction(otp: string) {
  const cleanOtp = (otp || '').trim()
  if (!/^\d{6}$/.test(cleanOtp)) {
    return { success: false, error: 'Please enter the 6-digit numeric OTP code.' }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: 'User is not authenticated.' }
    }

    const cookieStore = await cookies()
    const token = cookieStore.get('hope_pending_pw_remove')?.value
    if (!token) {
      return {
        success: false,
        error: 'No active password removal OTP request found or code expired. Please request a new code.',
      }
    }

    const pending = decodePendingPasswordRemoval(token)
    if (!pending || pending.userId !== user.id) {
      return { success: false, error: 'Invalid password removal verification session.' }
    }

    if (Date.now() > pending.expiresAt) {
      return { success: false, error: 'OTP code expired. Please request a new code.' }
    }

    if (pending.otp !== cleanOtp) {
      return { success: false, error: 'Invalid 6-digit OTP code. Please check and try again.' }
    }

    const { error } = await supabase.rpc('remove_user_password', {
      p_user_id: user.id,
    })

    if (error) {
      return { success: false, error: error.message }
    }

    cookieStore.delete('hope_pending_pw_remove')
    revalidatePath('/dashboard/settings')
    revalidatePath('/dashboard')

    return {
      success: true,
      message: 'Account password removed successfully. You can continue signing in via Google.',
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to remove password.'
    return { success: false, error: message }
  }
}

/**
 * Legacy/direct remove password (kept for compatibility, requires OTP in UI).
 */
export async function removePasswordAction() {
  return {
    success: false,
    error: 'OTP verification is required before removing your account password.',
  }
}
