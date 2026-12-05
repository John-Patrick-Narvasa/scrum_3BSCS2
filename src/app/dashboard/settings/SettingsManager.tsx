'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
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
  Image as ImageIcon,
  Upload,
  RotateCcw,
  Sparkles,
  ArrowRight,
  ChevronDown,
  ChevronRight,
} from 'lucide-react'
import LogoSeal from '@/components/LogoSeal'
import PasswordRequirementTooltip from '@/components/PasswordRequirementTooltip'
import {
  updateCurrentUserPasswordAction,
  attachPasswordForGoogleUserAction,
  removePasswordAction,
} from '@/lib/actions/auth.actions'

interface Props {
  userEmail: string
  fullName: string
  effectiveRole: string
  actualRole: string
  modules: string[]
  rights: string[]
  catalog?: { module_code: string; right_code: string; description: string }[]
  hasPassword?: boolean
  hasGoogleOAuth?: boolean
}

export default function SettingsManager({
  userEmail,
  fullName,
  effectiveRole,
  actualRole,
  modules,
  rights,
  catalog = [],
  hasPassword = true,
  hasGoogleOAuth = false,
}: Props) {
  const router = useRouter()
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({})

  function toggleModuleDropdown(modCode: string) {
    setExpandedModules((prev) => ({ ...prev, [modCode]: !prev[modCode] }))
  }
  const [userHasPassword, setUserHasPassword] = useState(hasPassword)
  const [removeLoading, setRemoveLoading] = useState(false)
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false)

  useEffect(() => {
    setUserHasPassword(hasPassword)
  }, [hasPassword])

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

  // Logo & Branding state
  const [activeLogo, setActiveLogo] = useState<string | null>(null)
  const [customLogoUrl, setCustomLogoUrl] = useState('')
  const [logoZoom, setLogoZoom] = useState<number>(100)
  const [logoFeedback, setLogoFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  )

  useEffect(() => {
    // Check saved logo & zoom
    const savedLogo = localStorage.getItem('hope_custom_logo')
    if (savedLogo) setActiveLogo(savedLogo)

    const savedZoom = localStorage.getItem('hope_logo_zoom')
    if (savedZoom && !isNaN(Number(savedZoom))) {
      setLogoZoom(Number(savedZoom))
    }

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

  function handleLogoFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setLogoFeedback({ type: 'err', text: 'Please select an image file (PNG, JPG, SVG, WebP).' })
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      setLogoFeedback({ type: 'err', text: 'Image file size must be less than 2MB.' })
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      localStorage.setItem('hope_custom_logo', result)
      setActiveLogo(result)
      setLogoFeedback({ type: 'ok', text: 'Seal logo successfully customized!' })
      window.dispatchEvent(new Event('hope_logo_change'))
    }
    reader.readAsDataURL(file)
  }

  function handleLogoUrlSave(e: React.FormEvent) {
    e.preventDefault()
    if (!customLogoUrl.trim()) return
    localStorage.setItem('hope_custom_logo', customLogoUrl.trim())
    setActiveLogo(customLogoUrl.trim())
    setCustomLogoUrl('')
    setLogoFeedback({ type: 'ok', text: 'Custom seal URL applied successfully!' })
    window.dispatchEvent(new Event('hope_logo_change'))
  }

  function handleZoomChange(zoomValue: number) {
    setLogoZoom(zoomValue)
    localStorage.setItem('hope_logo_zoom', String(zoomValue))
    window.dispatchEvent(new Event('hope_logo_change'))
  }

  function handleResetLogo() {
    localStorage.removeItem('hope_custom_logo')
    localStorage.removeItem('hope_logo_zoom')
    setActiveLogo(null)
    setLogoZoom(100)
    setLogoFeedback({ type: 'ok', text: 'Seal restored to default Hope, Inc. emblem.' })
    window.dispatchEvent(new Event('hope_logo_change'))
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

  async function handleRemovePassword() {
    setRemoveLoading(true)
    setPassFeedback(null)

    const res = await removePasswordAction()
    setRemoveLoading(false)
    setShowRemoveConfirm(false)

    if (res.success) {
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
        text: res.error || 'Failed to remove password.',
      })
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-lg p-5 shadow-card flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-primary-green dark:text-leaf-green" />
            <h1 className="text-xl sm:text-2xl font-bold text-charcoal-text dark:text-dark-text tracking-tight">
              Application & Accessibility Settings
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted-text dark:text-dark-muted mt-1">
            Customize display preferences, HCI universal design options, high-contrast, and account credentials.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 1. Theme & HCI Universal Design Preferences */}
        <div className="p-5 border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card space-y-5">
          <div className="flex items-center gap-2 border-b border-gray-100 dark:border-dark-border pb-3">
            <Sun className="w-4 h-4 text-primary-green dark:text-leaf-green" />
            <h2 className="text-sm font-bold text-charcoal-text dark:text-dark-text">
              Theme & Universal Design Modes
            </h2>
          </div>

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

        {/* 2. Security & Password Update */}
        <div className="p-5 border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card space-y-4">
          <div className="flex items-center gap-2 border-b border-gray-100 dark:border-dark-border pb-3">
            <KeyRound className="w-4 h-4 text-primary-green dark:text-leaf-green" />
            <h2 className="text-sm font-bold text-charcoal-text dark:text-dark-text">
              {!userHasPassword ? 'Set Initial Account Password' : 'Change Account Password'}
            </h2>
          </div>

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
                  {!showRemoveConfirm ? (
                    <button
                      type="button"
                      onClick={() => setShowRemoveConfirm(true)}
                      className="px-3 py-1.5 text-xs font-medium text-maroon hover:text-red-700 dark:text-red-300 dark:hover:text-red-200 border border-maroon/30 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition"
                      title="Remove password and rely solely on Google OAuth sign-in"
                    >
                      Remove Password
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 bg-red-50 dark:bg-red-950/40 p-2 rounded border border-maroon/30 text-xs">
                      <span className="text-[11px] text-maroon dark:text-red-300">
                        Remove password? (You will sign in via Google only)
                      </span>
                      <button
                        type="button"
                        disabled={removeLoading}
                        onClick={handleRemovePassword}
                        className="px-2 py-1 bg-maroon text-white text-[11px] font-bold rounded hover:bg-red-800 disabled:opacity-50 transition shadow-sm"
                      >
                        {removeLoading ? 'Removing...' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        disabled={removeLoading}
                        onClick={() => setShowRemoveConfirm(false)}
                        className="px-2 py-1 bg-gray-200 dark:bg-dark-border text-gray-700 dark:text-gray-300 text-[11px] rounded hover:bg-gray-300 transition"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </form>
        </div>

        {/* 3. Organization Branding & Seal Customization */}

      </div>

      {/* 3. System Diagnostics & Profile Summary */}
      <div className="p-5 border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card space-y-4">
        <div className="flex items-center gap-2 border-b border-gray-100 dark:border-dark-border pb-3">
          <Shield className="w-4 h-4 text-primary-green dark:text-leaf-green" />
          <h2 className="text-sm font-bold text-charcoal-text dark:text-dark-text">
            Enterprise Profile & Authorization State
          </h2>
        </div>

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

        {/* Clickable Module & Rights Dropdowns */}
        <div className="pt-3 border-t border-gray-100 dark:border-dark-border space-y-2">
          <div className="text-xs font-bold text-charcoal-text dark:text-dark-text">
            Module Access &amp; Granular Rights Breakdown
          </div>
          <p className="text-[11px] text-muted-text dark:text-dark-muted">
            Click any module below to inspect your granted permissions and quick-navigate.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
            {[
              { code: 'customer', label: 'Customer Management', href: '/dashboard/customer' },
              { code: 'product', label: 'Product Catalog & Pricing', href: '/dashboard/product/catalog' },
              { code: 'hr', label: 'Human Resources & Payroll', href: '/dashboard/hr/employees' },
              { code: 'sales', label: 'Sales Orders & Invoicing', href: '/dashboard/sales/orders' },
              { code: 'payment', label: 'Payments & Receipts', href: '/dashboard/sales/payments' },
              { code: 'reports', label: 'Operational & Executive Reports', href: '/dashboard/reports' },
            ].map((mod) => {
              const modCatalog = catalog.filter((c) => c.module_code === mod.code)
              const isAll = effectiveRole === 'superadmin' || effectiveRole === 'admin'
              const grantedInMod = isAll
                ? modCatalog.map((c) => c.right_code)
                : modCatalog.filter((c) => rights.includes(c.right_code)).map((c) => c.right_code)
              const isModuleEnabled = isAll || modules.includes(mod.code) || grantedInMod.length > 0
              const isExpanded = Boolean(expandedModules[mod.code])

              return (
                <div
                  key={mod.code}
                  className="border border-gray-200 dark:border-dark-border rounded-lg bg-[#FAF7F0]/60 dark:bg-dark-bg/60 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleModuleDropdown(mod.code)}
                    aria-expanded={isExpanded}
                    className="w-full p-3 flex items-center justify-between text-left hover:bg-emerald-50/50 dark:hover:bg-dark-border/40 transition"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-primary-green dark:text-leaf-green shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-muted-text shrink-0" />
                      )}
                      <div className="truncate">
                        <div className="text-xs font-bold text-charcoal-text dark:text-dark-text truncate">
                          {mod.label}
                        </div>
                        <div className="text-[10px] font-mono text-muted-text dark:text-dark-muted">
                          {isAll
                            ? `Full Access (${modCatalog.length}/${modCatalog.length})`
                            : `${grantedInMod.length}/${modCatalog.length} rights granted`}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        isModuleEnabled ? 'badge-active' : 'badge-inactive'
                      }`}
                    >
                      {isModuleEnabled ? 'Enabled' : 'Restricted'}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="px-3 pb-3 pt-1 border-t border-gray-200/70 dark:border-dark-border bg-white dark:bg-dark-surface space-y-2">
                      {modCatalog.length === 0 ? (
                        <div className="text-[11px] text-muted-text italic py-1">
                          No granular rights defined for this module.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-1 pt-1">
                          {modCatalog.map((r) => {
                            const hasRight = isAll || rights.includes(r.right_code)
                            return (
                              <div
                                key={r.right_code}
                                className={`flex items-center justify-between gap-2 px-2 py-1 rounded text-[11px] ${
                                  hasRight
                                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 text-charcoal-text dark:text-dark-text'
                                    : 'bg-gray-50 dark:bg-dark-bg/40 text-muted-text opacity-70'
                                }`}
                              >
                                <div className="min-w-0">
                                  <span className="font-mono font-bold text-primary-green dark:text-leaf-green mr-1.5">
                                    {r.right_code}
                                  </span>
                                  <span className="text-[10px] text-muted-text dark:text-dark-muted">
                                    {r.description}
                                  </span>
                                </div>
                                <span
                                  className={`text-[10px] font-semibold shrink-0 ${
                                    hasRight ? 'text-leaf-green' : 'text-maroon'
                                  }`}
                                >
                                  {hasRight ? 'Granted' : 'Denied'}
                                </span>
                              </div>
                            )
                          })}
                        </div>
                      )}

                      {isModuleEnabled && (
                        <div className="pt-1 flex justify-end">
                          <Link
                            href={mod.href}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-green dark:text-leaf-green hover:underline"
                          >
                            <span>Open {mod.label}</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
