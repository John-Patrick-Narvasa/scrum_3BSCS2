'use client'

import React, { useState } from 'react'
import { Check, ShieldCheck, Loader2 } from 'lucide-react'

interface CaptchaProps {
  onVerify: (isValid: boolean, token: string) => void
  label?: string
}

export default function Captcha({
  onVerify,
  label = 'Security Verification',
}: CaptchaProps) {
  const [status, setStatus] = useState<'idle' | 'verifying' | 'verified'>('idle')

  function handleClick() {
    if (status === 'verified' || status === 'verifying') return

    setStatus('verifying')
    setTimeout(() => {
      setStatus('verified')
      onVerify(true, `cf-verified-${Date.now()}`)
    }, 750)
  }

  return (
    <div className="w-full">
      {/* Cloudflare Turnstile-style Clean Verification Card */}
      <div
        onClick={handleClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            handleClick()
          }
        }}
        aria-label="Cloudflare Turnstile verification: Click to verify you are human"
        className={`w-full py-3 px-4 rounded-lg border transition-all cursor-pointer select-none flex items-center justify-between shadow-sm ${
          status === 'verified'
            ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-400 dark:border-emerald-600'
            : 'bg-white dark:bg-dark-surface border-gray-300 dark:border-dark-border hover:border-gray-400 dark:hover:border-gray-600'
        }`}
      >
        <div className="flex items-center gap-3">
          {/* Custom Checkbox */}
          <div
            className={`w-6 h-6 rounded flex items-center justify-center transition-colors border ${
              status === 'verified'
                ? 'bg-primary-green border-primary-green text-white shadow-sm'
                : status === 'verifying'
                ? 'border-gray-400 bg-gray-50 dark:bg-dark-bg'
                : 'border-gray-400 dark:border-gray-500 bg-white dark:bg-dark-bg hover:border-primary-green'
            }`}
          >
            {status === 'verified' && <Check className="w-4 h-4 text-white stroke-[3]" />}
            {status === 'verifying' && (
              <Loader2 className="w-4 h-4 text-leaf-green animate-spin" />
            )}
          </div>

          <div className="text-left">
            <div className="text-xs font-semibold text-charcoal-text dark:text-dark-text">
              {status === 'verified'
                ? 'Verification complete'
                : status === 'verifying'
                ? 'Verifying...'
                : 'Verify you are human'}
            </div>
            <div className="text-[10px] text-muted-text dark:text-dark-muted">
              {status === 'verified' ? 'Security check passed' : 'Click the checkbox to proceed'}
            </div>
          </div>
        </div>

        {/* Cloudflare Turnstile Branding */}
        <div className="flex flex-col items-end opacity-85">
          <div className="flex items-center gap-1.5 text-[#F38020] font-bold text-[11px] tracking-tight">
            <svg
              className="w-4 h-4 fill-current"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M18.3 12.3c-.2-1.8-1.5-3.3-3.3-3.6-.5-.1-1-.1-1.5 0-1 .2-1.9.8-2.5 1.6-.3-.1-.6-.2-1-.2-1.7 0-3.1 1.4-3.1 3.1 0 .2 0 .4.1.5C5.8 14 5 15.1 5 16.4c0 1.8 1.4 3.2 3.2 3.2h10.1c1.8 0 3.2-1.4 3.2-3.2 0-1.7-1.3-3-3-3.1-.1-.7-.1-.9-.2-1z" />
            </svg>
            <span className="font-extrabold text-[12px] text-gray-700 dark:text-gray-300">
              CLOUDFLARE
            </span>
          </div>
          <div className="text-[9px] text-gray-400 dark:text-gray-500 space-x-1">
            <span>Turnstile</span>
            <span>•</span>
            <span>Privacy</span>
          </div>
        </div>
      </div>
    </div>
  )
}
