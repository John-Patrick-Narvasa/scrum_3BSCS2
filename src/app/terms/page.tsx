// ============================================================================
// TERMS OF SERVICE PAGE
// ============================================================================
import React from 'react'
import Link from 'next/link'
import LogoSeal from '@/components/LogoSeal'
import { FileText, ArrowLeft } from 'lucide-react'

export const metadata = {
  title: 'Terms of Service | Hope, Inc. ERP',
  description: 'Terms of Service for Hope, Inc. ERP portal',
}

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-[#FAF7F0] dark:bg-dark-bg text-[#1C2A1E] dark:text-dark-text py-12 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="max-w-4xl mx-auto bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-2xl shadow-card p-6 sm:p-10 space-y-8">
        <div className="border-b border-gray-200 dark:border-dark-border pb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <LogoSeal size="lg" />
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-primary-green dark:text-leaf-green">
                Hope, Inc. ERP
              </h1>
              <p className="text-xs text-muted-text dark:text-dark-muted font-medium">
                Enterprise Resource Planning Portal • Terms of Service
              </p>
            </div>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-green dark:text-leaf-green hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Portal Home</span>
          </Link>
        </div>

        <div className="space-y-4 text-xs leading-relaxed text-charcoal-text dark:text-dark-text">
          <p className="text-muted-text dark:text-dark-muted">
            <strong>Last Updated:</strong> November 23, 2026
          </p>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-primary-green dark:text-leaf-green flex items-center gap-2">
              <FileText className="w-4 h-4" />
              1. Acceptance of Terms
            </h3>
            <p>
              By accessing and using the Hope, Inc. ERP system, you agree to comply with internal operational security policies and role-based access protocols.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-primary-green dark:text-leaf-green">
              2. User Accounts &amp; Access Controls
            </h3>
            <p>
              Access to subsystems (Customer, Product, HR, Sales, Payment, Governance) is granted exclusively through administrative authorization. Every action is audited and permanently logged.
            </p>
          </section>
        </div>

        <div className="border-t border-gray-200 dark:border-dark-border pt-6 text-center">
          <p className="text-[11px] text-muted-text dark:text-dark-muted">
            &copy; {new Date().getFullYear()} Hope, Inc. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  )
}
