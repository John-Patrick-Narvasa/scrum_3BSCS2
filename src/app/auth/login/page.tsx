// ============================================================================
// LOGIN PAGE
// Refactored per Clarified Logic Flow 2 (w/o Captcha):
//   Trigger: Input email, pass OR Continue Google
//   * Path A: Input Email & Password
//     - Decision — Correct inputs?
//       - No: invalid email/pass error
//       - Yes: Proceed dashboard [pending state initially if unapproved]
//   * Path B: Continue Google
//     - Choose account
//     - Decision — If exist?
//       - No: error, need to register
//       - Yes: Proceed dashboard [pending state initially if unapproved]
// ============================================================================
'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import LogoSeal from '@/components/LogoSeal'
import { loginAction, signInWithGoogleAction } from '@/lib/actions/auth.actions'
import { Lock, Mail, ArrowRight, ArrowLeft, AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // Listen for callback error or message searchParams (e.g. from Google OAuth or password reset)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const errorParam = params.get('error')
      const messageParam = params.get('message')
      if (errorParam) {
        setMessage({ type: 'err', text: errorParam })
      } else if (messageParam) {
        setMessage({ type: 'ok', text: messageParam })
      }
    }
  }, [])

  // ==========================================================================
  // PATH A: Input Email & Password
  // ==========================================================================
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setMessage(null)

    // Decision — Correct inputs? Checked server-side in loginAction
    const res = await loginAction({ email, password })
    if (res && !res.success) {
      // Decision — Correct inputs? No: invalid email/pass
      setLoading(false)
      setMessage({
        type: 'err',
        text: res.error || (res.errors ? Object.values(res.errors).flat().join(', ') : 'Invalid email or password.'),
      })
    }
    // Decision — Correct inputs? Yes: loginAction performs revalidatePath and redirect to /dashboard
  }

  // ==========================================================================
  // PATH B: Continue Google
  // ==========================================================================
  async function handleGoogleSignIn() {
    setGoogleLoading(true)
    setMessage(null)
    // Initiates Google OAuth with flow='login' (rejects unregistered users with error)
    const res = await signInWithGoogleAction('login')
    if (res?.success && res.redirectUrl) {
      window.location.assign(res.redirectUrl)
      return
    }
    setGoogleLoading(false)
    setMessage({ type: 'err', text: res?.error || 'Google authentication failed' })
  }

  return (
    <div className="min-h-screen bg-[#FAF7F0] dark:bg-dark-bg text-[#1C2A1E] dark:text-dark-text flex flex-col justify-center items-center p-4 transition-colors">
      <div className="w-full max-w-md bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-card p-6 sm:p-8 space-y-6">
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
            <LogoSeal size="lg" />
            <span className="font-extrabold text-xl tracking-tight text-primary-green dark:text-leaf-green">
              Hope, Inc. ERP
            </span>
          </Link>
          <h1 className="text-xl font-bold text-charcoal-text dark:text-dark-text tracking-tight">
            Sign In to Enterprise Portal
          </h1>
          <p className="text-xs text-muted-text dark:text-dark-muted">
            Access Hope, Inc. ERP operational subsystems, master catalog, and records
          </p>
        </div>

        {/* Feedback Alert */}
        {message && (
          <div
            role="alert"
            className={`p-3 rounded-lg text-xs border flex items-center gap-2 ${
              message.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-leaf-green text-primary-green dark:text-leaf-green'
                : 'bg-red-50 dark:bg-red-950/30 border-maroon text-maroon dark:text-red-300'
            }`}
          >
            {message.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-leaf-green" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-maroon" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {/* PATH B: Continue Google */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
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
            Or Sign In with Email
          </span>
          <div className="border-t border-gray-200 dark:border-dark-border w-full" />
        </div>

        {/* PATH A: Input Email & Password (w/o Captcha) */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-charcoal-text dark:text-dark-text mb-1">
              Work Email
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

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-xs font-semibold text-charcoal-text dark:text-dark-text">
                Password
              </label>
              {/* FLOW 3: Link to Reset (Forget Pass) */}
              <Link
                href="/auth/reset-password"
                className="text-xs font-semibold text-primary-green dark:text-leaf-green hover:underline"
              >
                Forgot Password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full py-2.5 px-4 bg-primary-green hover:bg-primary-hover text-white font-bold text-xs rounded-lg transition shadow-sm disabled:opacity-50 flex items-center justify-center gap-1.5"
          >
            <span>{loading ? 'Authenticating...' : 'Sign In'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Footer: Create Account Link & Privacy */}
        <div className="text-center pt-2 border-t border-gray-100 dark:border-dark-border space-y-2">
          <p className="text-xs text-muted-text dark:text-dark-muted">
            Don&apos;t have an account yet?{' '}
            <Link
              href="/auth/register"
              className="font-bold text-primary-green dark:text-leaf-green hover:underline"
            >
              Register here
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
