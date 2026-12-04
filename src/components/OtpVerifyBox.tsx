'use client'

import { useEffect, useState } from 'react'
import { verifyOtpCodeAction, resendOtpAction } from '@/lib/actions/auth.actions'

interface Props {
  email: string
  type: 'signup' | 'recovery'
  onVerified: () => void
}

export default function OtpVerificationBox({ email, type, onVerified }: Props) {
  const [otp, setOtp] = useState('')
  const [secondsLeft, setSecondsLeft] = useState(60)
  const [hasError, setHasError] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [verifying, setVerifying] = useState(false)

  useEffect(() => {
    if (secondsLeft <= 0) return
    const timer = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(timer)
  }, [secondsLeft])

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault()
    if (secondsLeft <= 0) {
      setHasError(true)
      setFeedback('OTP expired after 60 seconds. Please resend a new code.')
      return
    }
    if (!/^\d{6}$/.test(otp)) {
      setHasError(true)
      setFeedback('Please enter all 6 numeric digits before submitting.')
      return
    }

    setVerifying(true)
    setFeedback(null)
    const res = await verifyOtpCodeAction({ email, token: otp, type })
    setVerifying(false)

    if (res.success) {
      onVerified()
    } else {
      setHasError(true)
      setFeedback(res.error || 'Invalid OTP code.')
    }
  }

  async function handleResend() {
    setFeedback(null)
    const res = await resendOtpAction(email, type)
    if (res.success) {
      setOtp('')
      setHasError(false)
      setSecondsLeft(60)
      setFeedback(res.message || 'New 6-digit code sent.')
    } else {
      setFeedback(res.error || 'Could not resend OTP.')
    }
  }

  const canResend = secondsLeft === 0 && (hasError || secondsLeft === 0)

  return (
    <form onSubmit={handleVerify} className="p-4 border border-gray-200 dark:border-dark-border rounded-xl bg-gray-50 dark:bg-dark-bg/60 space-y-3.5 shadow-sm">
      <div className="flex justify-between items-center text-xs">
        <span className="font-semibold text-charcoal-text dark:text-dark-text">Enter 6-Digit OTP sent to {email}</span>
        <span className={`font-mono font-bold ${secondsLeft <= 10 ? 'text-maroon dark:text-red-400' : 'text-primary-green dark:text-leaf-green'}`}>
          {secondsLeft}s remaining
        </span>
      </div>

      {feedback && (
        <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-maroon/30 text-maroon dark:text-red-300 text-xs">
          {feedback}
        </div>
      )}

      <input
        type="text"
        inputMode="numeric"
        maxLength={6}
        placeholder="000000"
        value={otp}
        onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
        className="w-full p-2.5 border border-gray-300 dark:border-dark-border rounded-lg text-center font-mono text-xl tracking-[0.3em] font-bold bg-white dark:bg-dark-surface text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
      />

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={verifying || otp.length !== 6 || secondsLeft === 0}
          className="flex-1 py-2.5 bg-primary-green hover:bg-primary-hover text-white text-xs font-bold rounded-lg transition shadow-sm disabled:opacity-50"
        >
          {verifying ? 'Verifying...' : 'Verify 6-Digit Code'}
        </button>
        <button
          type="button"
          onClick={handleResend}
          disabled={!canResend}
          className="px-3.5 py-2.5 border border-gray-300 dark:border-dark-border rounded-lg text-xs font-semibold bg-white dark:bg-dark-surface text-charcoal-text dark:text-dark-text hover:bg-gray-100 dark:hover:bg-dark-border transition disabled:opacity-40"
        >
          Resend OTP {secondsLeft > 0 ? `(${secondsLeft}s)` : ''}
        </button>
      </div>
    </form>
  )
}
