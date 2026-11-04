// ============================================================================
// PRIVACY POLICY PAGE
// Compliant with Google OAuth Verification & RA 10173 (Data Privacy Act of 2012)
// ============================================================================
import React from 'react'
import Link from 'next/link'
import LogoSeal from '@/components/LogoSeal'
import { Shield, ArrowLeft, Mail, Lock, Database } from 'lucide-react'

export const metadata = {
  title: 'Privacy Policy | Hope, Inc. ERP',
  description: 'Privacy Policy and Data Protection guidelines for Hope, Inc. ERP portal',
}

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#FAF7F0] dark:bg-dark-bg text-[#1C2A1E] dark:text-dark-text py-12 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="max-w-4xl mx-auto bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-2xl shadow-card p-6 sm:p-10 space-y-8">
        {/* Header */}
        <div className="border-b border-gray-200 dark:border-dark-border pb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <LogoSeal size="lg" />
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-primary-green dark:text-leaf-green">
                Hope, Inc. ERP
              </h1>
              <p className="text-xs text-muted-text dark:text-dark-muted font-medium">
                Enterprise Resource Planning Portal • Data Privacy Policy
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

        {/* Introduction */}
        <div className="space-y-4 text-xs leading-relaxed text-charcoal-text dark:text-dark-text">
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-leaf-green/30 text-primary-green dark:text-leaf-green flex items-start gap-3">
            <Shield className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-bold text-sm">Commitment to Data Privacy</h2>
              <p className="mt-1 text-[11px] leading-relaxed">
                Hope, Inc. is committed to protecting your personal information and complying with applicable data privacy legislation, including the Philippine Republic Act No. 10173 (Data Privacy Act of 2012) and international security best practices.
              </p>
            </div>
          </div>

          <p className="text-muted-text dark:text-dark-muted">
            <strong>Last Updated:</strong> November 23, 2026
          </p>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-primary-green dark:text-leaf-green flex items-center gap-2">
              <Database className="w-4 h-4" />
              1. Information We Collect
            </h3>
            <p>
              When you interact with the Hope, Inc. ERP portal, we collect only the necessary credentials and profile information required for authentication and authorized role-based access:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-muted-text dark:text-dark-muted">
              <li>
                <strong>Basic Account Credentials:</strong> Full name (first name, last name), institutional or verified email address, and encrypted password credentials.
              </li>
              <li>
                <strong>Third-Party Authentication (Google OAuth):</strong> When choosing to sign in or register via Google, we receive your verified Google account email, name, and profile picture (via standard <code>openid</code>, <code>email</code>, and <code>profile</code> scopes). We do not request, access, or store your Google password or private Google Workspace files.
              </li>
              <li>
                <strong>Audit &amp; System Logs:</strong> Timestamped action trails (created, edited, soft-deleted records) associated with your user identity to maintain immutable enterprise traceability.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-primary-green dark:text-leaf-green flex items-center gap-2">
              <Lock className="w-4 h-4" />
              2. How We Use Your Data
            </h3>
            <p>The information collected is used strictly for enterprise operational purposes:</p>
            <ul className="list-disc pl-5 space-y-1 text-muted-text dark:text-dark-muted">
              <li>Authenticating authorized staff into administrative and operational subsystems.</li>
              <li>Enforcing two-layer authorization (Module switches and granular role rights).</li>
              <li>Dispatching 6-digit one-time password (OTP) verification codes for account registration and password recovery.</li>
              <li>Preventing unauthorized access and auditing operational transactions.</li>
            </ul>
            <p className="font-semibold text-charcoal-text dark:text-dark-text mt-2">
              We never sell, rent, or commercialize your personal information to third parties or advertising networks.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-primary-green dark:text-leaf-green flex items-center gap-2">
              <Shield className="w-4 h-4" />
              3. Data Security &amp; Storage
            </h3>
            <p>
              All user data is stored within secured PostgreSQL database clusters protected by PostgreSQL Row Level Security (RLS) policies and HTTPS/TLS encryption in transit. Passwords are cryptographically hashed using salted bcrypt server-side and are never accessible in plain text.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-primary-green dark:text-leaf-green flex items-center gap-2">
              <Mail className="w-4 h-4" />
              4. Contact the Data Protection Officer (DPO)
            </h3>
            <p>
              If you have any questions regarding this Privacy Policy, your rights under the Data Privacy Act (access, correction, or deletion), please contact our Data Protection Team:
            </p>
            <div className="p-3 rounded-lg bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border text-[11px] font-mono space-y-1">
              <div><strong>Organization:</strong> Hope, Inc. ERP Compliance Team</div>
              <div><strong>Email:</strong> support@hope-inc.com</div>
              <div><strong>Application URL:</strong> https://hope-inc-erp-ok-d51a.vercel.app/</div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 dark:border-dark-border pt-6 text-center">
          <p className="text-[11px] text-muted-text dark:text-dark-muted">
            &copy; {new Date().getFullYear()} Hope, Inc. All rights reserved. Educational Enterprise ERP System.
          </p>
        </div>
      </div>
    </div>
  )
}
