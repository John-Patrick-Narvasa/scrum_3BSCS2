'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import LogoSeal from '@/components/LogoSeal'
import PasswordRequirementTooltip from '@/components/PasswordRequirementTooltip'
import { Lock, ArrowRight, AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react'

export default function SetPasswordPage() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [showPasswordTooltip, setShowPasswordTooltip] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setShowPasswordTooltip(false)
    setFeedback(null)

    if (password.length < 8) {
      setFeedback({ type: 'err', text: 'Password must be at least 8 characters long.' })
      return
    }
    if (password !== confirmPassword) {
      setFeedback({ type: 'err', text: 'Passwords do not match.' })
      return
    }

    setSubmitting(true)
    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({ password })
    setSubmitting(false)

    if (error) {
      setFeedback({ type: 'err', text: error.message })
    } else {
      await supabase.auth.signOut()
      setFeedback({ type: 'ok', text: 'Password successfully updated! Redirecting to login...' })
      setTimeout(() => router.push('/auth/login?message=Password updated successfully. Please sign in.'), 1500)
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F0] dark:bg-dark-bg text-[#1C2A1E] dark:text-dark-text flex flex-col justify-center items-center p-4 transition-colors">
      <div className="w-full max-w-md bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-card p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2">
            <LogoSeal size="md" />
            <span className="font-extrabold text-xl tracking-tight text-primary-green dark:text-leaf-green">
              Hope, Inc. ERP
            </span>
          </Link>
          <h1 className="text-xl font-bold text-charcoal-text dark:text-dark-text tracking-tight">
            Set New Password
          </h1>
          <p className="text-xs text-muted-text dark:text-dark-muted">
            Establish your account credentials to access Hope, Inc. ERP
          </p>
        </div>

        {feedback && (
          <div
            role="alert"
            className={`p-3 rounded-lg text-xs border flex items-center gap-2 ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-leaf-green text-primary-green dark:text-leaf-green'
                : 'bg-red-50 dark:bg-red-950/30 border-maroon text-maroon dark:text-red-300'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-leaf-green" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-maroon" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-charcoal-text dark:text-dark-text">
                New Password
              </label>
              <Link
                href="/auth/reset-password"
                className="text-[11px] font-semibold text-primary-green dark:text-leaf-green hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="At least 8 characters"
                value={password}
                onFocus={() => setShowPasswordTooltip(true)}
                onBlur={() => setShowPasswordTooltip(false)}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-10 py-2 text-xs rounded-lg border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                title={showPassword ? 'Hide password' : 'Show password'}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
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
                placeholder="Repeat new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full pl-9 pr-10 py-2 text-xs rounded-lg border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                title={showConfirmPassword ? 'Hide password' : 'Show password'}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 bg-primary-green hover:bg-primary-hover text-white font-bold text-xs rounded-lg transition shadow-sm disabled:opacity-50 flex items-center justify-center gap-1.5"
          >
            <span>{submitting ? 'Updating...' : 'Set Password and Login'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  )
}
