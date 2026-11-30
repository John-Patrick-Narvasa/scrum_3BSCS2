// ============================================================================
// RESET (FORGET PASS) PAGE
// Refactored per Clarified Logic Flow 3:
//   1. Click forget pass -> Input email
//   2. Decision — Exist email?
//      - No: Error
//      - Yes: Proceed, give OTP code via email
//   3. Decision — Correct OTP?
//      - No: Error
//      - Yes: Proceed, change pass -> confirmed pass
//   4. Decision — Correct / match?
//      - No: Error
//      - Yes: Proceed, pass changed -> Proceed to login page
// ============================================================================
'use client'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import LogoSeal from '@/components/LogoSeal'
import PasswordRequirementTooltip from '@/components/PasswordRequirementTooltip'
import {
  requestPasswordResetOtpAction,
  verifyOtpCodeAction,
  resendOtpAction,
  updatePasswordAction,
} from '@/lib/actions/auth.actions'
import {
  Mail,
  Lock,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  KeyRound,
  Eye,
  EyeOff,
  RotateCcw,
} from 'lucide-react'

export default function ForgotPasswordPage() {
  const router = useRouter()

  // Steps: 'email' -> 'otp' -> 'new-password' -> 'done'
  const [step, setStep] = useState<'email' | 'otp' | 'new-password' | 'done'>('email')

  // Form states
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [showPasswordTooltip, setShowPasswordTooltip] = useState(false)

  // Timer & UI states
  const [secondsLeft, setSecondsLeft] = useState(60)
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // Read prefilled email or direct recovery step from URL searchParams
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const emailParam = params.get('email')
      const stepParam = params.get('step')
      if (emailParam) {
        setEmail(emailParam)
      }
      if (stepParam === 'update') {
        setStep('new-password')
      }
    }
  }, [])

  // Countdown timer for OTP
  useEffect(() => {
    if (step !== 'otp' || secondsLeft <= 0) return
    const interval = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(interval)
  }, [step, secondsLeft])

  // ==========================================================================
  // STEP 1: Input Email -> Decision: Exist email?
  // ==========================================================================
  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setStatus(null)

    // Call server action to check existence and send 6-digit OTP
    const res = await requestPasswordResetOtpAction(email)
    setLoading(false)

    if (res.success) {
      // Decision — Exist email? Yes: Proceed, give OTP code via email
      setStep('otp')
      setSecondsLeft(60)
      setStatus({
        type: 'ok',
        text: res.message || '6-digit password reset OTP sent to your email. Valid for 60 seconds.',
      })
    } else {
      // Decision — Exist email? No: Error
      setStatus({
        type: 'err',
        text: res.error || 'No account found with this email address.',
      })
    }
  }

  // ==========================================================================
  // STEP 2: Input OTP -> Decision: Correct OTP?
  // ==========================================================================
  async function handleOtpSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!/^\d{6}$/.test(otp)) {
      setStatus({ type: 'err', text: 'Please enter all 6 numeric digits of your OTP.' })
      return
    }

    setLoading(true)
    setStatus(null)

    // Decision — Correct OTP?
    const res = await verifyOtpCodeAction({ email, token: otp, type: 'recovery' })
    setLoading(false)

    if (res.success) {
      // Decision — Correct OTP? Yes: Proceed, change pass -> confirmed pass
      setStep('new-password')
      setStatus({
        type: 'ok',
        text: 'OTP verified successfully. Please enter your new password.',
      })
    } else {
      // Decision — Correct OTP? No: Error
      setStatus({
        type: 'err',
        text: res.error || 'Invalid or expired OTP code. Please check and try again.',
      })
    }
  }

  async function handleResendOtp() {
    setStatus(null)
    const res = await resendOtpAction(email, 'recovery')
    if (res.success) {
      setOtp('')
      setSecondsLeft(60)
      setStatus({ type: 'ok', text: res.message || 'A fresh 6-digit OTP code has been dispatched.' })
    } else {
      setStatus({ type: 'err', text: res.error || 'Failed to resend OTP.' })
    }
  }

  // ==========================================================================
  // STEP 3: Change Pass -> Decision: Correct / match?
  // ==========================================================================
  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault()
    setShowPasswordTooltip(false)
    setStatus(null)

    // Decision — Correct / match? (Min 8 chars, uppercase, lowercase, number)
    if (password.length < 8) {
      setStatus({ type: 'err', text: 'Password must be at least 8 characters long.' })
      return
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      setStatus({
        type: 'err',
        text: 'Password must contain at least one uppercase letter, one lowercase letter, and one number.',
      })
      return
    }
    if (password !== confirmPassword) {
      // Decision — Correct / match? No: Error
      setStatus({ type: 'err', text: 'Passwords do not match.' })
      return
    }

    setLoading(true)

    // Decision — Correct / match? Yes: Proceed, pass changed -> Proceed to login page
    const res = await updatePasswordAction(password)
    setLoading(false)
    if (res.success) {
      setStep('done')
      setStatus({
        type: 'ok',
        text: 'Password successfully changed! Redirecting to login page...',
      })
      setTimeout(() => {
        router.push('/auth/login?message=Password updated successfully. Please sign in with your new password.')
      }, 1800)
    } else {
      setStatus({ type: 'err', text: res.error || 'Failed to update password.' })
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F0] dark:bg-dark-bg text-[#1C2A1E] dark:text-dark-text flex flex-col justify-center items-center p-4 transition-colors">
      <div className="animate-page-enter w-full max-w-md bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-card p-6 sm:p-8 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2">
            {/* Seal logo: edit `src/components/LogoSeal.tsx` (tab icon is in `src/app/icon.tsx`) */}
            <LogoSeal size="md" />
            <span className="font-extrabold text-xl tracking-tight text-primary-green dark:text-leaf-green">
              Hope, Inc. ERP
            </span>
          </Link>
          <h1 className="text-xl font-bold text-charcoal-text dark:text-dark-text tracking-tight">
            Reset Password
          </h1>
          <p className="text-xs text-muted-text dark:text-dark-muted">
            {step === 'email' && 'Enter your registered email to receive a 6-digit verification code'}
            {step === 'otp' && `Enter the 6-digit OTP code dispatched to ${email}`}
            {step === 'new-password' && 'Enter and confirm your new secure password'}
            {step === 'done' && 'Your password has been changed successfully'}
          </p>
        </div>

        {/* Feedback Alert */}
        {status && (
          <div
            role="alert"
            className={`p-3 rounded-lg text-xs border flex items-center gap-2 ${
              status.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-leaf-green text-primary-green dark:text-leaf-green'
                : 'bg-red-50 dark:bg-red-950/30 border-maroon text-maroon dark:text-red-300'
            }`}
          >
            {status.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-leaf-green" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-maroon" />
            )}
            <span>{status.text}</span>
          </div>
        )}

        {/* STEP 1: Input Email */}
        {step === 'email' && (
          <form onSubmit={handleEmailSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-charcoal-text dark:text-dark-text mb-1">
                Registered Account Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  placeholder="user@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-primary-green hover:bg-primary-hover text-white font-bold text-xs rounded-lg transition shadow-sm disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              <span>{loading ? 'Checking account...' : 'Send 6-Digit OTP Code'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* STEP 2: Input 6-Digit OTP */}
        {step === 'otp' && (
          <form onSubmit={handleOtpSubmit} className="space-y-4">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-charcoal-text dark:text-dark-text">6-Digit Code</span>
              <span
                className={`font-mono font-bold ${
                  secondsLeft <= 10 ? 'text-maroon dark:text-red-400' : 'text-primary-green dark:text-leaf-green'
                }`}
              >
                {secondsLeft}s remaining
              </span>
            </div>

            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full p-2.5 border border-gray-300 dark:border-dark-border rounded-lg text-center font-mono text-2xl tracking-[0.3em] font-bold bg-white dark:bg-dark-surface text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
              autoFocus
            />

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={loading || otp.length !== 6 || secondsLeft === 0}
                className="flex-1 py-2.5 bg-primary-green hover:bg-primary-hover text-white text-xs font-bold rounded-lg transition shadow-sm disabled:opacity-50"
              >
                {loading ? 'Verifying OTP...' : 'Verify OTP'}
              </button>
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={secondsLeft > 0}
                className="px-3 py-2.5 border border-gray-300 dark:border-dark-border hover:bg-gray-100 dark:hover:bg-dark-border text-xs rounded-lg disabled:opacity-40 transition flex items-center gap-1 text-charcoal-text dark:text-dark-text"
                title={secondsLeft > 0 ? `Wait ${secondsLeft}s to resend` : 'Resend Code'}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Resend</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setStep('email')
                setStatus(null)
              }}
              className="w-full text-center text-xs text-muted-text hover:text-primary-green transition flex items-center justify-center gap-1 mt-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Change email address</span>
            </button>
          </form>
        )}

        {/* STEP 3: Change Pass & Confirm Pass */}
        {step === 'new-password' && (
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-charcoal-text dark:text-dark-text mb-1">
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="At least 8 chars (Uppercase, lowercase, number)"
                  value={password}
                  onFocus={() => setShowPasswordTooltip(true)}
                  onBlur={() => setShowPasswordTooltip(false)}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2 text-xs rounded-lg border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                <PasswordRequirementTooltip
                  password={password}
                  isVisible={showPasswordTooltip}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal-text dark:text-dark-text mb-1">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2 text-xs rounded-lg border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-primary-green hover:bg-primary-hover text-white font-bold text-xs rounded-lg transition shadow-sm disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              <span>{loading ? 'Changing password...' : 'Update Password & Proceed to Login'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* STEP 4: Success / Done */}
        {step === 'done' && (
          <div className="text-center space-y-4 py-4">
            <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-950/60 text-leaf-green rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-xs text-charcoal-text dark:text-dark-text font-medium">
              Password has been successfully updated. Redirecting to sign in...
            </p>
            <Link
              href="/auth/login"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-green dark:text-leaf-green hover:underline"
            >
              <span>Click here if not redirected automatically</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Footer Navigation */}
        <div className="text-center pt-2 border-t border-gray-100 dark:border-dark-border">
          <Link
            href="/auth/login"
            className="inline-flex items-center gap-1 text-xs text-muted-text dark:text-dark-muted hover:text-primary-green transition font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
