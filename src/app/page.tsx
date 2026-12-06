'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import LogoSeal from '@/components/LogoSeal'
import {
  ArrowRight,
  ShieldCheck,
  Package,
  Users,
  ShoppingCart,
  FileText,
  CreditCard,
  Building2,
  Lock,
  BarChart3,
  CheckCircle2,
  Sun,
  Moon,
} from 'lucide-react'

export default function HomePage() {
  const [isDark, setIsDark] = useState(false)

  useEffect(() => {
    const isDarkMode =
      localStorage.getItem('hope_theme') === 'dark' ||
      document.documentElement.classList.contains('dark')
    setIsDark(isDarkMode)
  }, [])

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

  return (
    <div className="min-h-screen bg-[#FAF7F0] dark:bg-dark-bg text-[#1C2A1E] dark:text-dark-text flex flex-col transition-colors">
      {/* 1. Hero Banner Section */}
      <section className="relative bg-[#184729] text-white overflow-hidden">
        {/* Subtle decorative leafy radial overlay */}
        <div className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(circle_at_top_right,_#E8B923_0%,_transparent_50%),radial-gradient(circle_at_bottom_left,_#3F7D4E_0%,_transparent_60%)]" />

        {/* Top Navbar */}
        <header className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {/* Seal logo: edit `src/components/LogoSeal.tsx` (tab icon is in `src/app/icon.tsx`) */}
            <LogoSeal size="navbar" />
            <span className="font-extrabold text-lg tracking-tight text-white">HOPE Inc.</span>
            <span className="hidden sm:inline-block text-xs uppercase px-2 py-0.5 rounded bg-emerald-800 text-emerald-200 font-semibold tracking-wider">
              ERP Portal
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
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

            <Link
              href="/auth/register"
              className="text-xs sm:text-sm font-semibold text-emerald-100 hover:text-white px-2.5 sm:px-3 py-1.5 transition"
            >
              Create Account
            </Link>
            <Link
              href="/auth/login"
              className="text-xs sm:text-sm font-bold bg-[#E8B923] hover:bg-[#D4A81E] text-[#1C2A1E] px-3.5 sm:px-4 py-1.5 rounded-md transition shadow-sm"
            >
              Sign In
            </Link>
          </div>
        </header>

        {/* Hero Content */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-20 md:pt-16 md:pb-24 animate-page-enter">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-8 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-900/80 border border-emerald-700/60 text-[#E8B923] text-xs font-semibold">
                <ShieldCheck className="w-4 h-4" />
                <span>Enterprise Resource Planning System</span>
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
                Integrated Operations & <br />
                <span className="text-[#E8B923]">Enterprise Governance</span>
              </h1>
              <p className="text-base sm:text-lg text-emerald-100/90 leading-relaxed font-normal">
                Welcome to the official Enterprise Resource Planning system of Hope, Inc. Providing unified
                subsystems for Customer Relations, Product Catalog & Effective Pricing, Human Resources,
                Sales Order Processing, Receivables, and Audited Reporting.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-3">
                <Link
                  href="/auth/login"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#E8B923] hover:bg-[#D4A81E] text-[#1C2A1E] font-bold text-sm rounded-lg transition shadow-md"
                >
                  <span>Access System Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/auth/register"
                  className="inline-flex items-center gap-2 px-6 py-3 border border-white/40 hover:bg-white/10 text-white font-semibold text-sm rounded-lg transition"
                >
                  <span>Register for Access</span>
                </Link>
              </div>
            </div>

            {/* Official Enterprise Seal Featured Hero Card */}
            <div className="lg:col-span-4 flex flex-col items-center justify-center">

                <div className="relative">
                  <div className="absolute -inset-3 bg-gradient-to-r from-[#E8B923]/40 to-emerald-400/40 rounded-full blur-xl opacity-75 group-hover:opacity-100 transition" />
                  <LogoSeal size="hero" className="relative ring-4 ring-[#E8B923]/60 shadow-2xl" />
                </div>
                <div className="space-y-1">
                </div>

            </div>
          </div>
        </div>
      </section>

      {/* 2. Core Enterprise Subsystems Overview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-charcoal-text dark:text-dark-text tracking-tight">
            Integrated Subsystems
          </h2>
          <p className="text-xs sm:text-sm text-muted-text dark:text-dark-muted mt-1">
            Hope, Inc. ERP connects every operational department with real-time transactional integrity and tamper-evident audit stamps.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* Subsystem 1: Customers */}
          <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card space-y-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-primary-green dark:text-leaf-green flex items-center justify-center font-bold">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-charcoal-text dark:text-dark-text">
              Customer Management
            </h3>
            <p className="text-xs text-muted-text dark:text-dark-muted leading-relaxed">
              Maintain customer directories, account details, contact information, credit limits, and historical purchasing records.
            </p>
            <div className="text-[11px] font-semibold text-leaf-green flex items-center gap-1.5 pt-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Full lifecycle tracking with soft delete</span>
            </div>
          </div>

          {/* Subsystem 2: Products & Pricing */}
          <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card space-y-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-primary-green dark:text-leaf-green flex items-center justify-center font-bold">
              <Package className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-charcoal-text dark:text-dark-text">
              Product & Price History
            </h3>
            <p className="text-xs text-muted-text dark:text-dark-muted leading-relaxed">
              Standardized product catalog with discrete units of measure and chronological, effective-dated price auditing.
            </p>
            <div className="text-[11px] font-semibold text-leaf-green flex items-center gap-1.5 pt-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Date-effective pricing lookups</span>
            </div>
          </div>

          {/* Subsystem 3: Human Resources */}
          <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card space-y-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-primary-green dark:text-leaf-green flex items-center justify-center font-bold">
              <Building2 className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-charcoal-text dark:text-dark-text">
              Human Resources & Payroll
            </h3>
            <p className="text-xs text-muted-text dark:text-dark-muted leading-relaxed">
              Department hierarchies, organizational job positions, employee master files, and career job history progressions.
            </p>
            <div className="text-[11px] font-semibold text-leaf-green flex items-center gap-1.5 pt-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>RA 10173 privacy-controlled salary view</span>
            </div>
          </div>

          {/* Subsystem 4: Sales & Invoicing */}
          <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card space-y-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-primary-green dark:text-leaf-green flex items-center justify-center font-bold">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-charcoal-text dark:text-dark-text">
              Sales Orders & Invoicing
            </h3>
            <p className="text-xs text-muted-text dark:text-dark-muted leading-relaxed">
              Multi-line sales orders linked to verified customers and staff, with automatic unit pricing locked to transaction date.
            </p>
            <div className="text-[11px] font-semibold text-leaf-green flex items-center gap-1.5 pt-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Atomic RPC transactions & order locks</span>
            </div>
          </div>

          {/* Subsystem 5: Payments */}
          <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card space-y-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-primary-green dark:text-leaf-green flex items-center justify-center font-bold">
              <CreditCard className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-charcoal-text dark:text-dark-text">
              Payments & Receivables
            </h3>
            <p className="text-xs text-muted-text dark:text-dark-muted leading-relaxed">
              Official receipt creation, overpayment prevention guards, and dynamic open-balance views across all transactions.
            </p>
            <div className="text-[11px] font-semibold text-leaf-green flex items-center gap-1.5 pt-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Row-locked balance validation</span>
            </div>
          </div>

          {/* Subsystem 6: Reports & RBAC */}
          <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card space-y-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-primary-green dark:text-leaf-green flex items-center justify-center font-bold">
              <BarChart3 className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-charcoal-text dark:text-dark-text">
              Reports & Role Governance
            </h3>
            <p className="text-xs text-muted-text dark:text-dark-muted leading-relaxed">
              Comprehensive analytics, printable executive summaries, and 40-right granular role-based access control.
            </p>
            <div className="text-[11px] font-semibold text-leaf-green flex items-center gap-1.5 pt-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Immutable audit logs & RLS policies</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Institutional Governance Section */}
      <section className="bg-white dark:bg-dark-surface border-y border-gray-200 dark:border-dark-border py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center md:text-left">
            <div className="space-y-2">
              <div className="font-bold text-sm text-primary-green dark:text-leaf-green flex items-center justify-center md:justify-start gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>Strict Non-Destructive Integrity</span>
              </div>
              <p className="text-xs text-muted-text dark:text-dark-muted leading-relaxed">
                No business row is ever hard deleted. Statuses toggle between ACTIVE and INACTIVE with automated audit stamps.
              </p>
            </div>

            <div className="space-y-2">
              <div className="font-bold text-sm text-primary-green dark:text-leaf-green flex items-center justify-center md:justify-start gap-1.5">
                <Lock className="w-4 h-4" />
                <span>Data Privacy Act (RA 10173)</span>
              </div>
              <p className="text-xs text-muted-text dark:text-dark-muted leading-relaxed">
                Sensitive salary and personally identifiable demographic information are cryptographically secured and strictly partitioned.
              </p>
            </div>

            <div className="space-y-2">
              <div className="font-bold text-sm text-primary-green dark:text-leaf-green flex items-center justify-center md:justify-start gap-1.5">
                <FileText className="w-4 h-4" />
                <span>Zero Derived Stored State</span>
              </div>
              <p className="text-xs text-muted-text dark:text-dark-muted leading-relaxed">
                Totals, balances, and current prices are calculated in real-time through verified PostgreSQL views and RPC procedures.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto max-w-7xl mx-auto px-4 sm:px-6 py-8 text-center text-xs text-muted-text dark:text-dark-muted space-y-2">
        <div>
          &copy; {new Date().getFullYear()} <strong>Hope, Inc.</strong> — Enterprise Resource Planning System. All rights reserved.
        </div>
        <div className="text-[11px] opacity-75">
          Municipal Office Theme: "Leafy Green / Banana Tree" • System Version 2.0
        </div>
      </footer>
    </div>
  )
}
