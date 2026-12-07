// ============================================================================
// REGISTER PAGE
// Refactored per Clarified Logic Flow 1 (w/o Captcha):
//   Trigger: Input needed fields OR Google Sign-In continue
//   * Path A: Input Needed Fields
//     - Input email, password, confirm pass, name
//     - Decision — Real email? (No: Error; Yes: Proceed to account check)
//     - Decision — Account exist? (Yes: Error; No: Proceed to pass input)
//     - Decision — Pass confirm correct? (No: Error; Yes: pass set -> Proceed to login)
//   * Path B: Google Sign-In Continue
//     - Choose Google account
//     - Decision — If exist? (Yes: acc already exist error; No: Acc made -> Proceed to login)
// ============================================================================
'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { registerWithOtpAction, signInWithGoogleAction } from '@/lib/actions/auth.actions'
import LogoSeal from '@/components/LogoSeal'
import OtpVerificationBox from '@/components/OtpVerifyBox'
import PasswordRequirementTooltip from '@/components/PasswordRequirementTooltip'
import { Lock, Mail, User, ArrowRight, AlertCircle, CheckCircle2, Eye, EyeOff, ArrowLeft } from 'lucide-react'

export default function RegisterPage() {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [showPasswordTooltip, setShowPasswordTooltip] = useState(false)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [step, setStep] = useState<'form' | 'otp' | 'completed'>('form')

  // Listen for query params (e.g. from Google OAuth callback or deep links)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const errorParam = params.get('error')
      const stepParam = params.get('step')
      const emailParam = params.get('email')

      if (errorParam) {
        setStatus({ type: 'err', text: errorParam })
      } else if (stepParam === 'otp' && emailParam) {
        setForm((prev) => ({ ...prev, email: emailParam }))
        setStep('otp')
        setStatus({
          type: 'ok',
          text: `A 6-digit verification code has been dispatched to ${emailParam}. Please enter it below (valid for 60 seconds).`,
        })
      }
    }
  }, [])

  // ==========================================================================
  // PATH A: Input Needed Fields
  // ==========================================================================
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setShowPasswordTooltip(false)

    // Decision — Pass confirm correct?
    if (form.password !== form.confirmPassword) {
      setStatus({ type: 'err', text: 'Passwords do not match. Please verify and confirm.' })
      return
    }

    setLoading(true)
    setStatus(null)

    // Decision checks (Real email? Account exist? Password rules?) handled server-side
    const res = await registerWithOtpAction(form)
    setLoading(false)

    if (res.success) {
      // Proceed to OTP verification step
      setStep('otp')
      setStatus({
        type: 'ok',
        text: res.message || '6-digit verification code sent to your email. Valid for 60 seconds.',
      })
    } else {
      // Decision — Real email? No: Error OR Account exist? Yes: Error
      setStatus({
        type: 'err',
        text: res.error || 'Registration failed. Please check your inputs.',
      })
    }
  }

  // ==========================================================================
  // PATH B: Google Sign-In Continue
  // ==========================================================================
  async function handleGoogleSignUp() {
    setGoogleLoading(true)
    setStatus(null)
    // Initiates Google OAuth with flow='register' (rejects existing users with error)
    const res = await signInWithGoogleAction('register')
    if (res?.success && res.redirectUrl) {
      window.location.assign(res.redirectUrl)
      return
    }
    setGoogleLoading(false)
    setStatus({ type: 'err', text: res?.error || 'Google Registration failed.' })
  }

  return (
    <div className="min-h-screen bg-[#FAF7F0] dark:bg-dark-bg text-[#1C2A1E] dark:text-dark-text flex flex-col justify-center items-center p-4 transition-colors">
      <div className="w-full max-w-lg bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-card p-6 sm:p-8 space-y-6">
        {/* Back Link */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-muted-text dark:text-dark-muted hover:text-primary-green dark:hover:text-leaf-green transition font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>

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
            Create an Account
          </h1>
          <p className="text-xs text-muted-text dark:text-dark-muted">
            {step === 'otp'
              ? 'Verify your email address with the 6-digit one-time password'
              : 'Register for internal operational access. New accounts will be in pending approval state.'}
          </p>
        </div>

        {/* Feedback Alert */}
        {status && (
          <div
            role="alert"
            className={`p-3.5 rounded-lg text-xs border flex items-start gap-2.5 ${
              status.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-leaf-green text-primary-green dark:text-leaf-green'
                : 'bg-red-50 dark:bg-red-950/30 border-maroon text-maroon dark:text-red-300'
            }`}
          >
            {status.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-leaf-green mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-maroon mt-0.5" />
            )}
            <span className="leading-relaxed">{status.text}</span>
          </div>
        )}

        {/* ================================================================== */}
        {/* STEP 1: Registration Form (Path A or Path B)                        */}
        {/* ================================================================== */}
        {step === 'form' && (
          <>
            {/* PATH B: Google Sign-In Continue */}
            <button
              type="button"
              onClick={handleGoogleSignUp}
              disabled={googleLoading || loading}
              className="w-full py-2.5 px-4 rounded-lg border border-gray-300 dark:border-dark-border bg-white dark:bg-dark-bg hover:bg-gray-50 dark:hover:bg-dark-border font-semibold text-xs text-charcoal-text dark:text-dark-text transition flex items-center justify-center gap-2.5 shadow-sm disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
            </button>

            <div className="relative flex items-center justify-center">
              <div className="border-t border-gray-200 dark:border-dark-border w-full" />
              <span className="bg-white dark:bg-dark-surface px-3 text-[11px] uppercase tracking-wider text-muted-text dark:text-dark-muted font-bold">
                Or Input Needed Fields
              </span>
              <div className="border-t border-gray-200 dark:border-dark-border w-full" />
            </div>

            {/* PATH A: Input Needed Fields Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-charcoal-text dark:text-dark-text mb-1">
                    First Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Juan"
                      value={form.firstName}
                      onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal-text dark:text-dark-text mb-1">
                    Last Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Dela Cruz"
                      value={form.lastName}
                      onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                      required
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal-text dark:text-dark-text mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    placeholder="name@gmail.com, name@neu.edu.ph, etc."
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                    required
                  />
                </div>
                <p className="text-[10px] text-muted-text dark:text-dark-muted mt-1">
                  Decision — Real email? Must be a genuine domain (@gmail.com, @neu.edu.ph, @outlook.com, etc.).
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal-text dark:text-dark-text mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Min 8 chars, 1 uppercase, 1 lowercase, 1 number"
                    value={form.password}
                    onFocus={() => setShowPasswordTooltip(true)}
                    onBlur={() => setShowPasswordTooltip(false)}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full pl-9 pr-10 py-2 text-xs rounded-lg border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <PasswordRequirementTooltip
                    password={form.password}
                    isVisible={showPasswordTooltip}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal-text dark:text-dark-text mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Repeat your password"
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    className="w-full pl-9 pr-10 py-2 text-xs rounded-lg border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                    title={showConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="w-full py-2.5 px-4 bg-primary-green hover:bg-primary-hover text-white font-bold text-xs rounded-lg transition shadow-sm disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                <span>{loading ? 'Validating & dispatching code...' : 'Register Account'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </>
        )}

        {/* ================================================================== */}
        {/* STEP 2: 6-Digit Email OTP Verification Box (Decision — Correct OTP?)*/}
        {/* ================================================================== */}
        {step === 'otp' && (
          <div className="space-y-4">
            <OtpVerificationBox
              email={form.email}
              type="signup"
              onVerified={() => {
                setStep('completed')
                setStatus({
                  type: 'ok',
                  text: 'Account email successfully verified! Proceed to sign in.',
                })
              }}
            />

            <button
              type="button"
              onClick={() => {
                setStep('form')
                setStatus(null)
              }}
              className="w-full text-center text-xs text-muted-text hover:text-primary-green transition flex items-center justify-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to registration fields</span>
            </button>
          </div>
        )}

        {/* ================================================================== */}
        {/* STEP 3: Completed -> Proceed to Login                              */}
        {/* ================================================================== */}
        {step === 'completed' && (
          <div className="text-center space-y-4 py-4">
            <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-950/60 text-leaf-green rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-charcoal-text dark:text-dark-text">
                Account Successfully Created
              </h2>
              <p className="text-xs text-muted-text dark:text-dark-muted mt-1 leading-relaxed">
                Your account has been created in a pending state awaiting administrator review.
                You can now proceed to sign in to access your pending dashboard.
              </p>
            </div>
            <Link
              href="/auth/login"
              className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 bg-primary-green hover:bg-primary-hover text-white text-xs font-bold rounded-lg transition shadow-sm"
            >
              <span>Proceed to Sign In</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {/* Footer Navigation */}
        <div className="text-center pt-2 border-t border-gray-100 dark:border-dark-border space-y-2">
          <p className="text-xs text-muted-text dark:text-dark-muted">
            Already have an account?{' '}
            <Link
              href="/auth/login"
              className="font-bold text-primary-green dark:text-leaf-green hover:underline"
            >
              Sign in here
            </Link>
          </p>
          <div className="flex justify-center items-center gap-3 text-[10px] text-muted-text dark:text-dark-muted">
            <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
            <span>•</span>
            <Link href="/terms" className="hover:underline">Terms of Service</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
