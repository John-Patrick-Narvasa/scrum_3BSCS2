'use client'

import React from 'react'
import { Check, Dot, ShieldCheck } from 'lucide-react'

interface Props {
  password: string
  isVisible: boolean
  className?: string
}

export function validatePasswordStrength(password: string) {
  const hasMinLength = password.length >= 8
  const hasUppercase = /[A-Z]/.test(password)
  const hasLowercase = /[a-z]/.test(password)
  const hasNumber = /[0-9]/.test(password)
  const allValid = hasMinLength && hasUppercase && hasLowercase && hasNumber

  return {
    hasMinLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    allValid,
  }
}

export default function PasswordRequirementTooltip({
  password,
  isVisible,
  className = '',
}: Props) {
  const { hasMinLength, hasUppercase, hasLowercase, hasNumber, allValid } =
    validatePasswordStrength(password)

  // Expected Behavior: Dismiss/hide the password recommendation UI once
  // the password field loses focus (onBlur), meets requirements, or the form is submitted.
  if (!isVisible || allValid) {
    return null
  }

  const items = [
    { label: 'At least 8 characters', valid: hasMinLength },
    { label: 'One uppercase letter (A-Z)', valid: hasUppercase },
    { label: 'One lowercase letter (a-z)', valid: hasLowercase },
    { label: 'One number (0-9)', valid: hasNumber },
  ]

  return (
    <div
      role="tooltip"
      aria-live="polite"
      className={`absolute left-0 top-full mt-1.5 z-30 w-full max-w-xs p-3 bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-lg shadow-lg text-[11px] animate-in fade-in zoom-in-95 duration-150 ${className}`}
    >
      <div className="flex items-center gap-1.5 font-bold text-charcoal-text dark:text-dark-text mb-2 pb-1 border-b border-gray-100 dark:border-dark-border">
        <ShieldCheck className="w-3.5 h-3.5 text-leaf-green" />
        <span>Password Requirements</span>
      </div>
      <ul className="space-y-1.5">
        {items.map((item, idx) => (
          <li
            key={idx}
            className={`flex items-center gap-1.5 transition-colors ${
              item.valid
                ? 'text-primary-green dark:text-leaf-green font-medium'
                : 'text-muted-text dark:text-dark-muted'
            }`}
          >
            {item.valid ? (
              <Check className="w-3.5 h-3.5 shrink-0 text-leaf-green stroke-[3]" />
            ) : (
              <Dot className="w-3.5 h-3.5 shrink-0 text-gray-400" />
            )}
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
