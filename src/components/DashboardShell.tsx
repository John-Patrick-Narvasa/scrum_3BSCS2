'use client'

import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import Navbar from './Navbar'
import Sidebar, { SUBSYSTEM_NAVIGATION, canAccessNavItem } from './Sidebar'
import { ToastProvider } from './ui/ToastProvider'
import { ShieldAlert, ArrowLeft, Clock, KeyRound } from 'lucide-react'

interface Props {
  userEmail: string
  fullName: string
  effectiveRole: string
  actualRole: string
  previewPreset: string
  rights: string[]
  accountStatus?: string
  hasPassword?: boolean
  children: React.ReactNode
}

export default function DashboardShell({
  userEmail,
  fullName,
  effectiveRole,
  actualRole,
  previewPreset,
  rights,
  accountStatus = 'active',
  hasPassword = true,
  children,
}: Props) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [showPasswordRecommendation, setShowPasswordRecommendation] = useState(!hasPassword)
  const pathname = usePathname()

  useEffect(() => {
    setShowPasswordRecommendation(!hasPassword)
  }, [hasPassword])

  useEffect(() => {
    function handlePasswordSet() {
      setShowPasswordRecommendation(false)
    }
    function handlePasswordRemoved() {
      setShowPasswordRecommendation(true)
    }
    window.addEventListener('hope_password_set', handlePasswordSet)
    window.addEventListener('hope_password_removed', handlePasswordRemoved)
    return () => {
      window.removeEventListener('hope_password_set', handlePasswordSet)
      window.removeEventListener('hope_password_removed', handlePasswordRemoved)
    }
  }, [])

  // Verify route authorization against active role & granted permissions
  const matchedNavItem = SUBSYSTEM_NAVIGATION.flatMap((g) => g.items)
    .filter((item) => item.href !== '/dashboard' && item.href !== '/dashboard/settings')
    .find((item) => pathname.startsWith(item.href))

  const isRouteAllowed = matchedNavItem
    ? canAccessNavItem(matchedNavItem, effectiveRole, rights, accountStatus)
    : true

  return (
    <ToastProvider>
    <div className="h-screen overflow-hidden print:h-auto print:overflow-visible print:block bg-[#FAF7F0] dark:bg-dark-bg text-[#1C2A1E] dark:text-dark-text flex flex-col transition-colors">
      <Navbar
        userEmail={userEmail}
        fullName={fullName}
        effectiveRole={effectiveRole}
        actualRole={actualRole}
        previewPreset={previewPreset}
        onToggleMobileMenu={() => setMobileOpen((prev) => !prev)}
      />

      <div className="flex flex-1 overflow-hidden print:block print:overflow-visible">
        <Sidebar
          effectiveRole={effectiveRole}
          rights={rights}
          accountStatus={accountStatus}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <main className="flex-1 min-w-0 p-2 sm:p-4 overflow-y-auto overscroll-contain print:overflow-visible print:p-0">
          {/* FLOW 2: Pending state banner for newly registered / unapproved accounts */}
          {accountStatus === 'pending' && (
            <div className="mb-4 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 flex items-start gap-3 shadow-sm print:hidden">
              <Clock className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div className="text-xs space-y-1">
                <div className="font-bold uppercase tracking-wider text-[11px] text-amber-800 dark:text-amber-300">
                  Account Status: Pending Administrator Approval
                </div>
                <p className="leading-relaxed">
                  Your account credentials have been verified, and your profile is currently in a{' '}
                  <strong>pending approval state</strong>. An administrator must activate your profile
                  and assign module rights before operational business records can be accessed or modified.{' '}
                  <Link href="/dashboard/settings" className="underline font-bold">
                    Request Role Access
                  </Link>
                </p>
              </div>
            </div>
          )}

          {/* Recommendation to set password for Google-registered users without a password */}
          {showPasswordRecommendation && (
            <div className="mb-4 p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200 flex items-start justify-between gap-3 shadow-sm print:hidden">
              <div className="flex items-start gap-3">
                <KeyRound className="w-5 h-5 shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
                <div className="text-xs space-y-1">
                  <div className="font-bold uppercase tracking-wider text-[11px] text-blue-800 dark:text-blue-300">
                    Recommended: Set an Account Password
                  </div>
                  <p className="leading-relaxed">
                    You registered using Google and do not have an account password yet. Setting a password allows you to sign in using either Google or your email and password.
                  </p>
                </div>
              </div>
              <Link
                href="/dashboard/settings"
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg transition shrink-0 shadow-sm"
              >
                Set Password
              </Link>
            </div>
          )}

          {!isRouteAllowed ? (
            <div key={pathname} className="animate-page-enter p-8 max-w-xl mx-auto mt-12 bg-white dark:bg-dark-surface border border-maroon/30 rounded-xl shadow-card space-y-4">
              <div className="flex items-center gap-2 text-maroon font-mono font-bold text-xs uppercase tracking-wider">
                <ShieldAlert className="w-4 h-4 text-maroon" />
                <span>403 — Subsystem Permission Denied</span>
              </div>
              <h2 className="text-xl font-bold text-charcoal-text dark:text-dark-text tracking-tight">
                Access Denied under Role &ldquo;{effectiveRole.toUpperCase()}&rdquo;
              </h2>
              <p className="text-xs text-muted-text dark:text-dark-muted leading-relaxed">
                Your current role view does not have permission to open{' '}
                <span className="font-mono font-semibold text-primary-green dark:text-leaf-green">
                  {pathname}
                </span>
                . If you are an administrator evaluating department permissions, use the Role Previewer
                in the navigation bar to simulate another department view.
              </p>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary-green text-white text-xs font-bold rounded-md hover:bg-primary-hover transition shadow-sm"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Dashboard</span>
              </Link>
            </div>
          ) : (
            <div key={pathname} className="animate-page-enter">
              {children}
            </div>
          )}
        </main>
      </div>
    </div>
    </ToastProvider>
  )
}
