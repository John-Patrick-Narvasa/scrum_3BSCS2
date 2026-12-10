'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useFeedbackToast } from '@/components/ui/ToastProvider'
import { isRequestableRoleActive } from '@/lib/utils/role-request'
import {
  Settings,
  Moon,
  Sun,
  Eye,
  EyeOff,
  Type,
  Shield,
  KeyRound,
  Server,
  ZapOff,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  UserPlus,
  Send,
  Clock,
  XCircle,
} from 'lucide-react'
import PasswordRequirementTooltip from '@/components/PasswordRequirementTooltip'
import {
  updateCurrentUserPasswordAction,
  attachPasswordForGoogleUserAction,
  requestRemovePasswordOtpAction,
  confirmRemovePasswordWithOtpAction,
} from '@/lib/actions/auth.actions'
import {
  submitRoleRequestAction,
  cancelRoleRequestAction,
  type RequestableRoleKey,
} from '@/lib/actions/role-request.actions'

interface Props {
  userEmail: string
  fullName: string
  effectiveRole: string
  actualRole: string
  accountStatus?: string
  modules: string[]
  rights: string[]
  hasPassword?: boolean
  hasGoogleOAuth?: boolean
  initialRequests?: any[]
}

const REQUESTABLE_ROLE_OPTIONS: {
  key: RequestableRoleKey
  label: string
  description: string
}[] = [
  { key: 'CUST_ADMIN', label: 'Customer Admin', description: 'Manage customers & Top Customers report' },
  { key: 'HR_ADMIN', label: 'HR Admin', description: 'Departments, jobs, employees, job history & HR reports' },
  { key: 'PROD_ADMIN', label: 'Product Admin', description: 'Product catalog, price history & product reports' },
  { key: 'SALES_ADMIN', label: 'Sales & Payments Admin', description: 'Sales orders, line items, payments & sales reports' },
  { key: 'SYSTEM_ADMIN', label: 'System Admin', description: 'Approve users & assign subrole permissions (Superadmin approval)' },
  { key: 'SUPERADMIN', label: 'Superadmin', description: 'Full system governance & audit logs (Superadmin approval)' },
]

export default function SettingsManager({
  userEmail,
  fullName,
  effectiveRole,
  actualRole,
  accountStatus = 'active',
  modules,
  rights,
  hasPassword = true,
  hasGoogleOAuth = false,
  initialRequests = [],
}: Props) {
  const router = useRouter()
  const [userHasPassword, setUserHasPassword] = useState(hasPassword)
  const [removeLoading, setRemoveLoading] = useState(false)
  const [removeStep, setRemoveStep] = useState<'idle' | 'confirm' | 'otp'>('idle')
  const [removeOtp, setRemoveOtp] = useState('')
  const [removeSecondsLeft, setRemoveSecondsLeft] = useState(60)

  // Collapsible Settings Modules (dropdown / clickable accordion per module)
  const [openModules, setOpenModules] = useState<{
    appearance: boolean
    security: boolean
    accessRequest: boolean
    profile: boolean
  }>({
    appearance: true,
    security: true,
    accessRequest: true,
    profile: true,
  })

  function toggleModule(key: keyof typeof openModules) {
    setOpenModules((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  useEffect(() => {
    setUserHasPassword(hasPassword)
  }, [hasPassword])

  useEffect(() => {
    if (removeStep !== 'otp' || removeSecondsLeft <= 0) return
    const timer = setInterval(() => setRemoveSecondsLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(timer)
  }, [removeStep, removeSecondsLeft])

  // Appearance state
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('light')
  const [highContrast, setHighContrast] = useState(false)
  const [density, setDensity] = useState<'normal' | 'comfortable' | 'compact'>('normal')
  const [reducedMotion, setReducedMotion] = useState(false)

  // Password update state (Flow 4: Set Pass when logged in)
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [showPasswordTooltip, setShowPasswordTooltip] = useState(false)
  const [passLoading, setPassLoading] = useState(false)
  const [showForgotLink, setShowForgotLink] = useState(false)
  const [passFeedback, setPassFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  )

  // Role / Access Request state
  const [selectedReqRoles, setSelectedReqRoles] = useState<RequestableRoleKey[]>([])
  const [reqReason, setReqReason] = useState('')
  const [reqSubmitting, setReqSubmitting] = useState(false)
  const [, setReqFeedback] = useFeedbackToast()
  const [myRequests, setMyRequests] = useState<any[]>(initialRequests)

  useEffect(() => {
    setMyRequests(initialRequests)
  }, [initialRequests])

  useEffect(() => {
    // Check saved local theme or system default
    const savedTheme = (localStorage.getItem('hope_theme') as 'light' | 'dark' | 'system') || 'light'
    const savedContrast = localStorage.getItem('hope_contrast') === 'true'
    const savedDensity = (localStorage.getItem('hope_density') as 'normal' | 'comfortable' | 'compact') || 'normal'
    const savedMotion = localStorage.getItem('hope_reduced_motion') === 'true'

    setTheme(savedTheme)
    setHighContrast(savedContrast)
    setDensity(savedDensity)
    setReducedMotion(savedMotion)

    // Apply classes to documentElement
    if (savedTheme === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }

    if (savedContrast) {
      document.documentElement.classList.add('high-contrast')
    } else {
      document.documentElement.classList.remove('high-contrast')
    }

    document.documentElement.dataset.density = savedDensity

    if (savedMotion) {
      document.documentElement.classList.add('reduced-motion')
    } else {
      document.documentElement.classList.remove('reduced-motion')
    }
  }, [])

  function handleThemeChange(newTheme: 'light' | 'dark' | 'system') {
    setTheme(newTheme)
    localStorage.setItem('hope_theme', newTheme)

    if (newTheme === 'dark') {
      document.documentElement.classList.add('dark')
    } else if (newTheme === 'light') {
      document.documentElement.classList.remove('dark')
    } else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
      if (prefersDark) {
        document.documentElement.classList.add('dark')
      } else {
        document.documentElement.classList.remove('dark')
      }
    }
  }

  function handleHighContrastToggle() {
    const nextVal = !highContrast
    setHighContrast(nextVal)
    localStorage.setItem('hope_contrast', String(nextVal))
    if (nextVal) {
      document.documentElement.classList.add('high-contrast')
    } else {
      document.documentElement.classList.remove('high-contrast')
    }
  }

  function handleDensityChange(newDensity: 'normal' | 'comfortable' | 'compact') {
    setDensity(newDensity)
    localStorage.setItem('hope_density', newDensity)
    document.documentElement.dataset.density = newDensity
  }

  function handleReducedMotionToggle() {
    const nextVal = !reducedMotion
    setReducedMotion(nextVal)
    localStorage.setItem('hope_reduced_motion', String(nextVal))
    if (nextVal) {
      document.documentElement.classList.add('reduced-motion')
    } else {
      document.documentElement.classList.remove('reduced-motion')
    }
  }

  function toggleRequestRole(roleKey: RequestableRoleKey) {
    if (isRequestableRoleActive(roleKey, actualRole, rights)) return
    setSelectedReqRoles((prev) =>
      prev.includes(roleKey) ? prev.filter((r) => r !== roleKey) : [...prev, roleKey]
    )
  }

  async function handleRoleRequestSubmit(e: React.FormEvent) {
    e.preventDefault()
    setReqFeedback(null)
    if (selectedReqRoles.length === 0) {
      setReqFeedback({ type: 'err', text: 'Select at least one role to request.' })
      return
    }
    setReqSubmitting(true)
    try {
      const res = await submitRoleRequestAction({
        requestedRoles: selectedReqRoles,
        reason: reqReason,
      })
      if (!res.success) {
        setReqFeedback({ type: 'err', text: res.error ?? 'Failed to submit request.' })
      } else {
        setReqFeedback({ type: 'ok', text: res.message ?? 'Access request submitted!' })
        setSelectedReqRoles([])
        setReqReason('')
        router.refresh()
      }
    } finally {
      setReqSubmitting(false)
    }
  }

  async function handleCancelRoleRequest(requestId: string) {
    setReqFeedback(null)
    const res = await cancelRoleRequestAction(requestId)
    if (!res.success) {
      setReqFeedback({ type: 'err', text: res.error ?? 'Failed to cancel request.' })
    } else {
      setReqFeedback({ type: 'ok', text: res.message ?? 'Request cancelled.' })
      router.refresh()
    }
  }

  // FLOW 4: Set Pass (When Logged In)
  // Input past password -> Decision: Correct?
  // If No: Show error and display link to Forget Password flow
  // If Yes: Proceed to set new password
  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault()
    setShowPasswordTooltip(false)
    setPassFeedback(null)
    setShowForgotLink(false)

    // For Google users setting a password for the first time
    if (!userHasPassword) {
      if (passwordForm.newPassword !== passwordForm.confirmPassword) {
        setPassFeedback({ type: 'err', text: 'New passwords do not match.' })
        return
      }
      if (passwordForm.newPassword.length < 8) {
        setPassFeedback({ type: 'err', text: 'Password must be at least 8 characters long.' })
        return
      }

      setPassLoading(true)
      const res = await attachPasswordForGoogleUserAction({
        password: passwordForm.newPassword,
        confirmPassword: passwordForm.confirmPassword,
      })
      setPassLoading(false)

      if (res.success) {
        setUserHasPassword(true)
        window.dispatchEvent(new Event('hope_password_set'))
        router.refresh()
        setPassFeedback({
          type: 'ok',
          text: res.message || 'Password successfully created! You can now log in using Google OR your email and password.',
        })
        setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      } else {
        setPassFeedback({ type: 'err', text: res.error || 'Failed to set password.' })
      }
      return
    }

    if (!passwordForm.currentPassword) {
      setPassFeedback({ type: 'err', text: 'Please enter your current password.' })
      return
    }

    if (passwordForm.currentPassword === passwordForm.newPassword) {
      setPassFeedback({
        type: 'err',
        text: 'New password cannot be the same as your current password.',
      })
      return
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPassFeedback({ type: 'err', text: 'New passwords do not match.' })
      return
    }

    if (passwordForm.newPassword.length < 8) {
      setPassFeedback({ type: 'err', text: 'Password must be at least 8 characters long.' })
      return
    }

    setPassLoading(true)
    const res = await updateCurrentUserPasswordAction({
      currentPassword: passwordForm.currentPassword,
      password: passwordForm.newPassword,
      confirmPassword: passwordForm.confirmPassword,
    })
    setPassLoading(false)

    if (res.success) {
      setPassFeedback({
        type: 'ok',
        text: res.message || 'Password has been updated successfully.',
      })
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
    } else {
      // Flow 4: Decision — Correct? No: show forget pass link
      if ((res as any).showForgotPassword || res.error?.includes('Current password is incorrect')) {
        setShowForgotLink(true)
      }
      setPassFeedback({
        type: 'err',
        text:
          res.error ||
          (res.errors ? Object.values(res.errors).flat().join(', ') : 'Failed to update password'),
      })
    }
  }

  async function handleSendRemovePasswordOtp() {
    setRemoveLoading(true)
    setPassFeedback(null)

    const res = await requestRemovePasswordOtpAction()
    setRemoveLoading(false)

    if (res.success) {
      setRemoveStep('otp')
      setRemoveOtp('')
      setRemoveSecondsLeft(60)
      setPassFeedback({
        type: 'ok',
        text: res.message || `6-digit verification code sent to ${userEmail}.`,
      })
    } else {
      setPassFeedback({
        type: 'err',
        text: res.error || 'Failed to send verification code.',
      })
    }
  }

  async function handleConfirmRemovePasswordOtp() {
    if (!/^\d{6}$/.test(removeOtp)) {
      setPassFeedback({ type: 'err', text: 'Please enter the 6-digit numeric OTP code.' })
      return
    }
    setRemoveLoading(true)
    setPassFeedback(null)

    const res = await confirmRemovePasswordWithOtpAction(removeOtp)
    setRemoveLoading(false)

    if (res.success) {
      setRemoveStep('idle')
      setRemoveOtp('')
      setUserHasPassword(false)
      window.dispatchEvent(new Event('hope_password_removed'))
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setPassFeedback({
        type: 'ok',
        text: res.message || 'Account password removed. You can now sign in using Google.',
      })
      router.refresh()
    } else {
      setPassFeedback({
        type: 'err',
        text: res.error || 'Failed to verify OTP or remove password.',
      })
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-lg p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-primary-green dark:text-leaf-green" />
            <h1 className="text-xl sm:text-2xl font-bold text-charcoal-text dark:text-dark-text tracking-tight">
              Application &amp; Accessibility Settings
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted-text dark:text-dark-muted mt-1">
            Click any settings module below to expand or collapse its configuration panel.
          </p>
        </div>

        {/* Clickable Module Quick-Toggle Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: 'appearance' as const, label: 'Theme & HCI' },
            { key: 'security' as const, label: 'Security & Password' },
            { key: 'accessRequest' as const, label: 'Request Access' },
            { key: 'profile' as const, label: 'Profile & Access' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => toggleModule(item.key)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition inline-flex items-center gap-1 ${
                openModules[item.key]
                  ? 'bg-primary-green text-white border-primary-green shadow-sm'
                  : 'bg-[#FAF7F0] dark:bg-dark-bg text-charcoal-text dark:text-dark-text border-gray-300 dark:border-dark-border hover:bg-gray-100'
              }`}
            >
              <span>{item.label}</span>
              {openModules[item.key] ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {/* 1. Theme & HCI Universal Design Preferences (Dropdown Module) */}
        <div className="border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card overflow-hidden">
          <button
            type="button"
            onClick={() => toggleModule('appearance')}
            aria-expanded={openModules.appearance}
            className="w-full p-4 sm:p-5 flex items-center justify-between text-left bg-[#FAF7F0]/60 dark:bg-dark-bg/60 hover:bg-[#FAF7F0] dark:hover:bg-dark-bg transition"
          >
            <div className="flex items-center gap-2.5">
              <Sun className="w-4 h-4 text-primary-green dark:text-leaf-green" />
              <div>
                <h2 className="text-sm font-bold text-charcoal-text dark:text-dark-text">
                  Theme &amp; Universal Design Modes
                </h2>
                <p className="text-[11px] text-muted-text dark:text-dark-muted">
                  Color palette, high-contrast accessibility, table density, and reduced motion
                </p>
              </div>
            </div>
            {openModules.appearance ? (
              <ChevronUp className="w-4 h-4 text-primary-green dark:text-leaf-green shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-muted-text shrink-0" />
            )}
          </button>

          {openModules.appearance && (
            <div className="p-5 border-t border-gray-100 dark:border-dark-border space-y-5">

          {/* Dark Mode Selector */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-charcoal-text dark:text-dark-text block">
              Color Palette
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleThemeChange('light')}
                className={`p-3 rounded-lg border text-xs font-medium flex flex-col items-center gap-1.5 transition ${
                  theme === 'light'
                    ? 'border-primary-green bg-emerald-50 text-primary-green font-bold ring-1 ring-primary-green'
                    : 'border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-border'
                }`}
              >
                <Sun className="w-4 h-4 text-amber-500" />
                <span>Light (Parchment)</span>
              </button>

              <button
                type="button"
                onClick={() => handleThemeChange('dark')}
                className={`p-3 rounded-lg border text-xs font-medium flex flex-col items-center gap-1.5 transition ${
                  theme === 'dark'
                    ? 'border-leaf-green bg-emerald-950/40 text-leaf-green font-bold ring-1 ring-leaf-green'
                    : 'border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-border'
                }`}
              >
                <Moon className="w-4 h-4 text-emerald-400" />
                <span>Dark (Pine Moss)</span>
              </button>

              <button
                type="button"
                onClick={() => handleThemeChange('system')}
                className={`p-3 rounded-lg border text-xs font-medium flex flex-col items-center gap-1.5 transition ${
                  theme === 'system'
                    ? 'border-primary-green bg-emerald-50 dark:bg-emerald-950/40 text-primary-green dark:text-leaf-green font-bold ring-1 ring-primary-green'
                    : 'border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-border'
                }`}
              >
                <Server className="w-4 h-4 text-gray-500" />
                <span>System Default</span>
              </button>
            </div>
          </div>

          {/* Accessibility Toggles (HCI Principles) */}
          <div className="space-y-4 pt-3 border-t border-gray-100 dark:border-dark-border">
            {/* High Contrast */}
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-charcoal-text dark:text-dark-text flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-primary-green" />
                  <span>High Contrast Mode</span>
                </div>
                <p className="text-[11px] text-muted-text dark:text-dark-muted">
                  Strengthens borders and text contrast to ≥ 7:1 for low-vision readability.
                </p>
              </div>
              <input
                type="checkbox"
                checked={highContrast}
                onChange={handleHighContrastToggle}
                className="w-4 h-4 rounded text-primary-green focus:ring-primary-green cursor-pointer"
              />
            </div>

            {/* Typography Density */}
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-charcoal-text dark:text-dark-text flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5 text-primary-green" />
                  <span>Typography & Table Density</span>
                </div>
                <p className="text-[11px] text-muted-text dark:text-dark-muted">
                  Adjust UI spacing and font scale for comfortable reading.
                </p>
              </div>
              <select
                value={density}
                onChange={(e) => handleDensityChange(e.target.value as any)}
                className="p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
              >
                <option value="compact">Compact Density</option>
                <option value="normal">Standard (Normal)</option>
                <option value="comfortable">Comfortable Spacing</option>
              </select>
            </div>

            {/* Reduced Motion / Disable Animations & Transitions */}
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-charcoal-text dark:text-dark-text flex items-center gap-1.5">
                  <ZapOff className="w-3.5 h-3.5 text-primary-green" />
                  <span>Disable Animations &amp; Transitions (Reduced Motion)</span>
                </div>
                <p className="text-[11px] text-muted-text dark:text-dark-muted">
                  Disables page transitions, seal animations, and UI motion across the portal.
                </p>
              </div>
              <input
                type="checkbox"
                aria-label="Disable Animations and Transitions (Reduced Motion)"
                checked={reducedMotion}
                onChange={handleReducedMotionToggle}
                className="w-4 h-4 rounded text-primary-green focus:ring-primary-green cursor-pointer"
              />
            </div>
          </div>
            </div>
          )}
        </div>

        {/* 2. Security & Password Update (Dropdown Module) */}
        <div className="border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card overflow-hidden">
          <button
            type="button"
            onClick={() => toggleModule('security')}
            aria-expanded={openModules.security}
            className="w-full p-4 sm:p-5 flex items-center justify-between text-left bg-[#FAF7F0]/60 dark:bg-dark-bg/60 hover:bg-[#FAF7F0] dark:hover:bg-dark-bg transition"
          >
            <div className="flex items-center gap-2.5">
              <KeyRound className="w-4 h-4 text-primary-green dark:text-leaf-green" />
              <div>
                <h2 className="text-sm font-bold text-charcoal-text dark:text-dark-text">
                  {!userHasPassword ? 'Security & Set Initial Password' : 'Security & Password Management'}
                </h2>
                <p className="text-[11px] text-muted-text dark:text-dark-muted">
                  Change password, recover forgotten credentials via OTP, or OTP-verified password removal
                </p>
              </div>
            </div>
            {openModules.security ? (
              <ChevronUp className="w-4 h-4 text-primary-green dark:text-leaf-green shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-muted-text shrink-0" />
            )}
          </button>

          {openModules.security && (
            <div className="p-5 border-t border-gray-100 dark:border-dark-border space-y-4">

          {!userHasPassword && (
            <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200 text-xs leading-relaxed">
              <strong>Account Credential Option:</strong> You are currently authenticated via Google without an account password. Set an initial password below to enable sign-in with either Google or your email & password.
            </div>
          )}

          {passFeedback && (
            <div
              role="alert"
              className={`p-3 rounded text-xs border space-y-2 ${
                passFeedback.type === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-leaf-green text-primary-green dark:text-leaf-green'
                  : 'bg-red-50 dark:bg-red-950/30 border-maroon text-maroon dark:text-red-300'
              }`}
            >
              <div className="flex items-center gap-2">
                {passFeedback.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-leaf-green" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 text-maroon" />
                )}
                <span>{passFeedback.text}</span>
              </div>
              {/* FLOW 4: Decision — Correct? No: show forget pass link -> Proceed, forget password page */}
              {showForgotLink && (
                <div className="pt-2 border-t border-red-200 dark:border-red-900/40 flex items-center justify-between text-[11px]">
                  <span>Don&apos;t remember your past password?</span>
                  <Link
                    href={`/auth/reset-password?email=${encodeURIComponent(userEmail)}`}
                    className="font-bold underline text-maroon dark:text-red-300 hover:text-red-900 dark:hover:text-red-100 inline-flex items-center gap-1"
                  >
                    <span>Proceed to Forget Password</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            {userHasPassword && (
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                    Current Password
                  </label>
                  <Link
                    href={`/auth/reset-password?email=${encodeURIComponent(userEmail)}`}
                    className="text-[11px] font-semibold text-primary-green dark:text-leaf-green hover:underline flex items-center gap-1"
                  >
                    <span>Forgot Password?</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
                <div className="relative">
                  <input
                    type={showCurrentPassword ? 'text' : 'password'}
                    placeholder="Enter your current password"
                    value={passwordForm.currentPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                    }
                    className="w-full p-2 pr-10 border border-gray-300 dark:border-dark-border rounded text-xs bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                    title={showCurrentPassword ? 'Hide password' : 'Show password'}
                    aria-label={showCurrentPassword ? 'Hide password' : 'Show password'}
                  >
                    {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                New Secure Password
              </label>
              <div className="relative">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  placeholder="At least 8 characters (different from current)"
                  value={passwordForm.newPassword}
                  onFocus={() => setShowPasswordTooltip(true)}
                  onBlur={() => setShowPasswordTooltip(false)}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                  }
                  className="w-full p-2 pr-10 border border-gray-300 dark:border-dark-border rounded text-xs bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                  title={showNewPassword ? 'Hide password' : 'Show password'}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                <PasswordRequirementTooltip
                  password={passwordForm.newPassword}
                  isVisible={showPasswordTooltip}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Repeat new password"
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                  }
                  className="w-full p-2 pr-10 border border-gray-300 dark:border-dark-border rounded text-xs bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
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

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="submit"
                disabled={passLoading}
                className="px-4 py-2 bg-primary-green text-white text-xs font-semibold rounded hover:bg-primary-hover disabled:opacity-50 transition shadow-sm"
              >
                {passLoading ? 'Saving...' : !userHasPassword ? 'Create Account Password' : 'Update Password'}
              </button>

              {userHasPassword && hasGoogleOAuth && (
                <div>
                  {removeStep === 'idle' && (
                    <button
                      type="button"
                      onClick={() => setRemoveStep('confirm')}
                      className="px-3 py-1.5 text-xs font-medium text-maroon hover:text-red-700 dark:text-red-300 dark:hover:text-red-200 border border-maroon/30 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition"
                      title="Remove password and rely solely on Google OAuth sign-in (requires OTP)"
                    >
                      Remove Password
                    </button>
                  )}

                  {removeStep === 'confirm' && (
                    <div className="flex flex-wrap items-center gap-2 bg-red-50 dark:bg-red-950/40 p-2.5 rounded border border-maroon/30 text-xs">
                      <span className="text-[11px] text-maroon dark:text-red-300">
                        OTP email verification is required to remove your password.
                      </span>
                      <button
                        type="button"
                        disabled={removeLoading}
                        onClick={handleSendRemovePasswordOtp}
                        className="px-2.5 py-1 bg-maroon text-white text-[11px] font-bold rounded hover:bg-red-800 disabled:opacity-50 transition shadow-sm"
                      >
                        {removeLoading ? 'Sending OTP...' : 'Send 6-Digit OTP'}
                      </button>
                      <button
                        type="button"
                        disabled={removeLoading}
                        onClick={() => setRemoveStep('idle')}
                        className="px-2 py-1 bg-gray-200 dark:bg-dark-border text-gray-700 dark:text-gray-300 text-[11px] rounded hover:bg-gray-300 transition"
                      >
                        Cancel
                      </button>
                    </div>
                  )}

                  {removeStep === 'otp' && (
                    <div className="p-3 bg-red-50/70 dark:bg-red-950/30 border border-maroon/30 rounded-lg space-y-2.5 text-xs max-w-sm">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-maroon dark:text-red-300">
                          Enter 6-Digit OTP sent to {userEmail}
                        </span>
                        <span className="font-mono font-bold text-maroon dark:text-red-300">
                          {removeSecondsLeft}s
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="000000"
                          value={removeOtp}
                          onChange={(e) => setRemoveOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          className="w-28 p-1.5 border border-gray-300 dark:border-dark-border rounded text-center font-mono text-sm tracking-widest font-bold bg-white dark:bg-dark-surface text-charcoal-text dark:text-dark-text"
                        />
                        <button
                          type="button"
                          disabled={removeLoading || removeOtp.length !== 6}
                          onClick={handleConfirmRemovePasswordOtp}
                          className="px-2.5 py-1.5 bg-maroon text-white text-[11px] font-bold rounded hover:bg-red-800 disabled:opacity-50 transition"
                        >
                          {removeLoading ? 'Verifying...' : 'Verify & Remove'}
                        </button>
                        <button
                          type="button"
                          disabled={removeLoading || removeSecondsLeft > 0}
                          onClick={handleSendRemovePasswordOtp}
                          className="px-2 py-1.5 border border-gray-300 dark:border-dark-border text-[11px] rounded disabled:opacity-40 hover:bg-gray-100"
                        >
                          Resend
                        </button>
                        <button
                          type="button"
                          disabled={removeLoading}
                          onClick={() => {
                            setRemoveStep('idle')
                            setRemoveOtp('')
                          }}
                          className="px-2 py-1.5 text-[11px] text-muted-text hover:text-charcoal-text"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </form>
            </div>
          )}
        </div>



        {/* 3. Request Access & Role Promotion (Dropdown Module) */}
        <div className="border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card overflow-hidden">
          <button
            type="button"
            onClick={() => toggleModule('accessRequest')}
            aria-expanded={openModules.accessRequest}
            className="w-full p-4 sm:p-5 flex items-center justify-between text-left bg-[#FAF7F0]/60 dark:bg-dark-bg/60 hover:bg-[#FAF7F0] dark:hover:bg-dark-bg transition"
          >
            <div className="flex items-center gap-2.5">
              <UserPlus className="w-4 h-4 text-primary-green dark:text-leaf-green" />
              <div>
                <h2 className="text-sm font-bold text-charcoal-text dark:text-dark-text">
                  Request Access &amp; Role Promotion
                </h2>
                <p className="text-[11px] text-muted-text dark:text-dark-muted">
                  Request subrole or system permissions from administrators (available for approved/active users)
                </p>
              </div>
            </div>
            {openModules.accessRequest ? (
              <ChevronUp className="w-4 h-4 text-primary-green dark:text-leaf-green shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-muted-text shrink-0" />
            )}
          </button>

          {openModules.accessRequest && (
            <div className="p-5 border-t border-gray-100 dark:border-dark-border space-y-4">

              {accountStatus === 'blocked' ? (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-maroon/30 text-xs text-maroon dark:text-red-300">
                  Blocked accounts cannot submit access requests.
                </div>
              ) : accountStatus !== 'active' ? (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/50 text-xs text-amber-900 dark:text-amber-200">
                  Your account is currently <strong>pending</strong> administrator approval. You cannot submit role requests until your account is approved.
                </div>
              ) : (
                <form onSubmit={handleRoleRequestSubmit} className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-charcoal-text dark:text-dark-text block mb-2">
                      Select Requested Role(s)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {REQUESTABLE_ROLE_OPTIONS.map((opt) => {
                        const isHeld = isRequestableRoleActive(opt.key, actualRole, rights)
                        const isPending =
                          !isHeld &&
                          myRequests.some(
                            (r) =>
                              r.status === 'pending' &&
                              Array.isArray(r.requested_roles) &&
                              r.requested_roles.includes(opt.key)
                          )
                        const isDisabled = isHeld || isPending
                        const checked = !isDisabled && selectedReqRoles.includes(opt.key)
                        return (
                          <label
                            key={opt.key}
                            className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 transition ${
                              isDisabled
                                ? 'border-gray-200 dark:border-dark-border bg-gray-100/80 dark:bg-dark-bg/60 opacity-60 cursor-not-allowed'
                                : checked
                                ? 'cursor-pointer border-primary-green bg-emerald-50/70 dark:bg-emerald-950/30 ring-1 ring-primary-green'
                                : 'cursor-pointer border-gray-200 dark:border-dark-border hover:bg-gray-50 dark:hover:bg-dark-bg'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isDisabled}
                              onChange={() => toggleRequestRole(opt.key)}
                              className="mt-0.5 rounded text-primary-green focus:ring-primary-green disabled:opacity-50 disabled:cursor-not-allowed"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-charcoal-text dark:text-dark-text">
                                  {opt.label}
                                </span>
                                {isHeld && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-primary-green dark:bg-emerald-950 dark:text-leaf-green shrink-0">
                                    Active
                                  </span>
                                )}
                                {isPending && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 shrink-0">
                                    Pending
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-muted-text dark:text-dark-muted">
                                {opt.description}
                              </div>
                            </div>
                          </label>
                        )
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="role-request-reason"
                      className="text-xs font-semibold text-charcoal-text dark:text-dark-text block mb-1"
                    >
                      Justification / Reason <span className="text-maroon">*</span>
                    </label>
                    <textarea
                      id="role-request-reason"
                      rows={2}
                      value={reqReason}
                      onChange={(e) => setReqReason(e.target.value)}
                      placeholder="Explain which department or workflow you need access to..."
                      required
                      minLength={3}
                      maxLength={500}
                      className="w-full p-2.5 border border-gray-300 dark:border-dark-border rounded-lg text-xs bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={reqSubmitting || selectedReqRoles.length === 0}
                    className="px-4 py-2 bg-primary-green hover:bg-leaf-green text-white text-xs font-bold rounded-lg disabled:opacity-50 transition inline-flex items-center gap-1.5 shadow-sm"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{reqSubmitting ? 'Submitting...' : 'Submit Access Request'}</span>
                  </button>
                </form>
              )}

              {myRequests.length > 0 && (
                <div className="pt-3 border-t border-gray-100 dark:border-dark-border space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted-text dark:text-dark-muted">
                    Your Recent Access Requests
                  </div>
                  <div className="space-y-2">
                    {myRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-dark-bg border border-gray-200 dark:border-dark-border flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {(req.requested_roles ?? []).map((r: string) => (
                              <span
                                key={r}
                                className="px-2 py-0.5 rounded bg-white dark:bg-dark-surface border border-gray-300 dark:border-dark-border font-mono text-[10px] font-bold text-primary-green dark:text-leaf-green"
                              >
                                {r}
                              </span>
                            ))}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                req.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : req.status === 'rejected'
                                  ? 'bg-red-100 text-maroon'
                                  : req.status === 'cancelled'
                                  ? 'bg-gray-200 text-gray-700'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {req.status}
                            </span>
                          </div>
                          <p className="text-[11px] text-muted-text dark:text-dark-muted">
                            {req.reason}
                          </p>
                          {req.decision_note && (
                            <p className="text-[11px] italic text-charcoal-text dark:text-dark-text">
                              Reviewer note: {req.decision_note}
                            </p>
                          )}
                        </div>
                        {req.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => handleCancelRoleRequest(req.id)}
                            className="px-2.5 py-1 border border-maroon/40 text-maroon hover:bg-red-50 rounded text-[11px] font-semibold inline-flex items-center gap-1 transition"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Cancel</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. System Diagnostics & Profile Summary (Dropdown Module) */}
        <div className="border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card overflow-hidden">
          <button
            type="button"
            onClick={() => toggleModule('profile')}
            aria-expanded={openModules.profile}
            className="w-full p-4 sm:p-5 flex items-center justify-between text-left bg-[#FAF7F0]/60 dark:bg-dark-bg/60 hover:bg-[#FAF7F0] dark:hover:bg-dark-bg transition"
          >
            <div className="flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-primary-green dark:text-leaf-green" />
              <div>
                <h2 className="text-sm font-bold text-charcoal-text dark:text-dark-text">
                  Enterprise Profile &amp; Authorization State
                </h2>
                <p className="text-[11px] text-muted-text dark:text-dark-muted">
                  Active account identity, role tier, module switches, and granted granular rights
                </p>
              </div>
            </div>
            {openModules.profile ? (
              <ChevronUp className="w-4 h-4 text-primary-green dark:text-leaf-green shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-muted-text shrink-0" />
            )}
          </button>

          {openModules.profile && (
            <div className="p-5 border-t border-gray-100 dark:border-dark-border space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                <div className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-dark-bg border border-gray-200 dark:border-dark-border">
                  <span className="text-muted-text dark:text-dark-muted block">Signed In As</span>
                  <span className="font-semibold text-charcoal-text dark:text-dark-text">
                    {fullName || 'Staff Member'}
                  </span>
                  <span className="block font-mono text-[11px] text-gray-500">{userEmail}</span>
                </div>

                <div className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-dark-bg border border-gray-200 dark:border-dark-border">
                  <span className="text-muted-text dark:text-dark-muted block">Assigned Role Tier</span>
                  <span className="font-mono font-bold uppercase text-primary-green dark:text-leaf-green">
                    {effectiveRole}
                  </span>
                  {actualRole !== effectiveRole && (
                    <span className="block text-[10px] text-amber-700">Previewing Preset</span>
                  )}
                </div>

                <div className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-dark-bg border border-gray-200 dark:border-dark-border">
                  <span className="text-muted-text dark:text-dark-muted block">Active Modules</span>
                  <span className="font-bold text-charcoal-text dark:text-dark-text">
                    {effectiveRole === 'superadmin' ? 'All (6 Switches)' : `${modules.length} Modules`}
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-dark-bg border border-gray-200 dark:border-dark-border">
                  <span className="text-muted-text dark:text-dark-muted block">Granular Rights</span>
                  <span className="font-bold text-charcoal-text dark:text-dark-text">
                    {effectiveRole === 'superadmin' ? 'Full Access (40/40)' : `${rights.length} Rights Granted`}
                  </span>
                </div>
              </div>

              {rights.length > 0 && effectiveRole !== 'superadmin' && (
                <div className="pt-2 border-t border-gray-100 dark:border-dark-border">
                  <div className="text-[11px] font-semibold text-muted-text dark:text-dark-muted mb-2">
                    Granted Right Codes:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {rights.map((r) => (
                      <span
                        key={r}
                        className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/30 border border-leaf-green/30 font-mono text-[10px] font-semibold text-primary-green dark:text-leaf-green"
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
