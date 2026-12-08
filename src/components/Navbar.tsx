'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { logoutAction } from '@/lib/actions/auth.actions'
import { getMyNotificationsAction, markNotificationReadAction } from '@/lib/actions/role-request.actions'
import RoleSwitcher from './RoleSwitcher'
import LogoSeal from './LogoSeal'
import {
  Sun,
  Moon,
  Menu,
  LogOut,
  ChevronDown,
  Shield,
  Settings,
  Bell,
} from 'lucide-react'

interface NavbarProps {
  userEmail: string
  fullName: string
  effectiveRole: string
  actualRole: string
  previewPreset: string
  onToggleMobileMenu?: () => void
}

export default function Navbar({
  userEmail,
  fullName,
  effectiveRole,
  actualRole,
  previewPreset,
  onToggleMobileMenu,
}: NavbarProps) {
  const router = useRouter()
  const [isDark, setIsDark] = useState(false)
  const [userDropdownOpen, setUserDropdownOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifications, setNotifications] = useState<any[]>([])
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    const isDarkMode =
      localStorage.getItem('hope_theme') === 'dark' ||
      document.documentElement.classList.contains('dark')
    setIsDark(isDarkMode)

    let active = true
    getMyNotificationsAction().then((res) => {
      if (!active) return
      setNotifications(res.notifications ?? [])
      setUnreadCount(res.unreadCount ?? 0)
    })
    return () => {
      active = false
    }
  }, [])

  async function handleMarkAllRead() {
    await markNotificationReadAction()
    setNotifications((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })))
    setUnreadCount(0)
  }

  function toggleTheme() {
    const nextDark = !isDark
    setIsDark(nextDark)
    if (nextDark) {
      document.documentElement.classList.add('dark')
      localStorage.setItem('hope_theme', 'dark')
    } else {
      document.documentElement.classList.remove('dark')
      localStorage.setItem('hope_theme', 'light')
    }
  }

  async function handleSignOut() {
    await logoutAction()
  }

  // Derive initials for avatar
  const initials = fullName
    ? fullName
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : userEmail.substring(0, 2).toUpperCase()

  return (
    <header className="sticky top-0 z-30 h-14 bg-[#1F5B34] text-white px-4 lg:px-6 flex items-center justify-between shadow-md print:hidden transition-colors">
      {/* Brand & Mobile Hamburger */}
      <div className="flex items-center gap-3">
        {onToggleMobileMenu && (
          <button
            type="button"
            onClick={onToggleMobileMenu}
            className="lg:hidden p-1.5 rounded-md hover:bg-white/10 text-white/90 transition"
            aria-label="Toggle navigation drawer"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        <Link href="/dashboard" className="flex items-center gap-2.5 group">
          {/* Seal logo: edit `src/components/LogoSeal.tsx` (tab icon is in `src/app/icon.tsx`) */}
          <LogoSeal size="navbar" />
          <div className="flex flex-col leading-none">
            <span className="font-bold text-sm tracking-tight text-white group-hover:text-[#E8B923] transition">
              Hope, Inc.
            </span>
            <span className="text-[10px] text-emerald-200/80 font-normal">
              ERP Portal
            </span>
          </div>
        </Link>

        {actualRole === 'superadmin' && previewPreset !== 'ACTUAL' && (
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E8B923] text-[#1C2A1E] shadow-sm">
            Preview: {effectiveRole.toUpperCase()}
          </span>
        )}
      </div>

      {/* Right Controls: Role Previewer (Superadmin only), Theme, User Pill */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Role Switcher - Superadmin Only */}
        {actualRole === 'superadmin' && (
          <div className="hidden sm:block">
            <RoleSwitcher currentPreset={previewPreset} actualRole={actualRole} />
          </div>
        )}

        {/* Notification Bell */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition"
            aria-label="Notifications"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#E8B923] text-[#1C2A1E] text-[10px] font-extrabold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
              <div className="absolute right-0 mt-2 w-80 rounded-lg bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border shadow-modal py-2 z-50 text-xs text-charcoal-text dark:text-dark-text">
                <div className="px-3 py-1.5 border-b border-gray-100 dark:border-dark-border flex items-center justify-between">
                  <span className="font-bold">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[11px] font-semibold text-primary-green hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-gray-100 dark:divide-dark-border">
                  {notifications.length === 0 ? (
                    <div className="px-3 py-4 text-center text-muted-text">No notifications yet.</div>
                  ) : (
                    notifications.map((n) => (
                      <Link
                        key={n.id}
                        href={n.type === 'ROLE_REQUEST_SUBMITTED' ? '/dashboard/admin/rights' : '/dashboard/settings'}
                        onClick={() => setNotifOpen(false)}
                        className={`block px-3 py-2.5 hover:bg-gray-50 dark:hover:bg-dark-bg transition ${
                          !n.read_at ? 'bg-amber-50/50 dark:bg-amber-950/20' : ''
                        }`}
                      >
                        <div className="font-semibold text-[11px]">
                          {n.type === 'ROLE_REQUEST_SUBMITTED'
                            ? `Access request from ${n.payload?.requester_name || n.payload?.requester_email}`
                            : `Access request ${n.payload?.decision ?? 'updated'}`}
                        </div>
                        {n.payload?.requested_roles && (
                          <div className="text-[10px] font-mono text-primary-green dark:text-leaf-green mt-0.5">
                            {(n.payload.requested_roles as string[]).join(', ')}
                          </div>
                        )}
                      </Link>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Dark Mode Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          className="p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition"
          aria-label="Toggle dark mode theme"
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {isDark ? (
            <Sun className="w-4 h-4 text-banana-gold" />
          ) : (
            <Moon className="w-4 h-4 text-emerald-200" />
          )}
        </button>

        {/* User Pill Avatar & Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setUserDropdownOpen(!userDropdownOpen)}
            className="flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 transition text-left"
            aria-expanded={userDropdownOpen}
            aria-label="User account menu"
          >
            <div className="w-6 h-6 rounded-full bg-[#E8B923] text-[#1C2A1E] text-[11px] font-bold flex items-center justify-center shadow-sm">
              {initials}
            </div>
            <span className="hidden lg:inline text-xs font-semibold text-white max-w-[120px] truncate">
              {fullName || userEmail.split('@')[0]}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-white/70" />
          </button>

          {userDropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setUserDropdownOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-56 rounded-lg bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border shadow-modal py-1.5 z-50 text-xs text-charcoal-text dark:text-dark-text">
                <div className="px-3 py-2 border-b border-gray-100 dark:border-dark-border">
                  <div className="font-bold text-gray-900 dark:text-dark-text truncate">
                    {fullName || 'Staff Member'}
                  </div>
                  <div className="font-mono text-[11px] text-muted-text dark:text-dark-muted truncate">
                    {userEmail}
                  </div>
                  <div className="mt-1 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-100 text-primary-green dark:bg-emerald-950 dark:text-leaf-green">
                    Role: {effectiveRole}
                  </div>
                </div>

                {actualRole === 'superadmin' && (
                  <div className="sm:hidden p-2 border-b border-gray-100 dark:border-dark-border">
                    <RoleSwitcher currentPreset={previewPreset} actualRole={actualRole} />
                  </div>
                )}

                <Link
                  href="/dashboard/settings"
                  onClick={() => setUserDropdownOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 hover:bg-gray-100 dark:hover:bg-dark-border transition"
                >
                  <Settings className="w-3.5 h-3.5 text-gray-500" />
                  <span>Settings & Preferences</span>
                </Link>

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2 px-3 py-2 text-maroon hover:bg-red-50 dark:hover:bg-red-950/30 transition text-left"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
