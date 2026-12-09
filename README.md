# Hope, Inc. ERP — Enterprise Resource Planning Portal

[![Next.js](https://img.shields.io/badge/Next.js-16.4-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue?logo=typescript)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth%20%26%20Postgres-3ECF8E?logo=supabase)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-38B2AC?logo=tailwind_css)](https://tailwindcss.com/)
[![Vitest](https://img.shields.io/badge/Vitest-passing-6E9F18?logo=vitest)](https://vitest.dev/)

---

## Table of Contents

- [1. Project Purpose & Architecture](#1-project-purpose--architecture)
  - [Core Architectural Tenets](#core-architectural-tenets)
- [2. Key Features](#2-key-features)
  - [Authentication & Account Security (w/o CAPTCHA)](#authentication--account-security-wo-captcha)
  - [Operational Subsystems](#operational-subsystems)
- [3. Installation & Setup Guide](#3-installation--setup-guide)
  - [Prerequisites](#prerequisites)
  - [1. Clone the Repository](#1-clone-the-repository)
  - [2. Install Project Dependencies](#2-install-project-dependencies)
  - [3. Configure Environment Variables](#3-configure-environment-variables)
  - [4. Apply Database Migrations](#4-apply-database-migrations)
  - [5. Run the Local Development Server](#5-run-the-local-development-server)
  - [6. Run Quality & Testing Gates](#6-run-quality--testing-gates)
- [4. Supabase Email Configuration Guide](#4-supabase-email-configuration-guide)
  - [A. Auth Settings](#a-auth-settings)
  - [B. Email Templates](#b-email-templates)
- [5. Team Credits](#5-team-credits)

---

## 1. Project Purpose & Architecture

**Hope, Inc. ERP** is a modern, database-driven Enterprise Resource Planning web portal designed for the fictitious small business **Hope, Inc.** Instead of relying on separate spreadsheets per department, the system unifies customer relationship management, product catalog and pricing history, human resources, sales orders, billing and payment reconciliation, read-only reporting, and administrative governance against a single PostgreSQL database.

### Core Architectural Tenets
1. **Traceability & Audit Logging:** Every business operation writes a tamper-evident audit trail (`audit_log`) and automatically records formatted actor/timestamp stamps via PostgreSQL triggers.
2. **Soft Deletes Only:** Hard `DELETE` statements on business records are strictly forbidden. Deletions mark rows `INACTIVE`, and active child dependencies prevent premature deactivation.
3. **Two-Layer Authorization:**
   - *Layer 1 (Module Switches):* User-level tile access to functional subsystems.
   - *Layer 2 (Granular Right Codes):* Fine-grained action rights (e.g., `CUST_ADD`, `PROD_EDIT`, `JHIST_VIEW`, `PAY_ADD`).
4. **Defense-in-Depth:** Permission checks are enforced simultaneously in Server Actions (`requireRight`) and in PostgreSQL via Row-Level Security (RLS) policies.
5. **Pending Approval Onboarding:** Every new registration creates an account with status `pending`. Authenticated pending accounts can view the portal in a restricted overview state, but RLS denies access to operational database records until activated by an administrator.
6. **Data Privacy Act (RA 10173) Compliance:** Sensitive employee salary and birth date details require explicit `JHIST_VIEW` entitlement.

---

## 2. Key Features

### Authentication & Account Security (w/o CAPTCHA)
- **Path A (Direct Registration):** Real institutional email validation (`@gmail.com`, `@neu.edu.ph`, `@outlook.com`, etc.), password complexity rules, confirmation matching, and 6-digit email OTP verification.
- **Path B (Google OAuth):** One-click sign-in or registration via Google, provisioning unapproved accounts directly into the pending approval state.
- **Pending Approval Gate:** Authenticated pending accounts land on the dashboard with a persistent **Pending Approval Banner** and access limited to the Overview and Preferences (no operational reports or record editing).
- **3-Step In-Page Password Reset:**
  1. *Email verification:* Verifies account existence and dispatches a 6-digit OTP.
  2. *OTP verification:* Enforces 60-second expiration with instant resend.
  3. *Password update:* Validates complexity and updates password, redirecting cleanly to sign-in.
- **In-App Password Management:** Authenticated users can change credentials from Settings with current password verification and a direct **"Forgot Password?"** link, and the **Set Password** screen also provides a **"Forgot password?"** link to `/auth/reset-password`.
- **Access Request Notifications:** Users can request elevated module/role access from Settings, which notifies active **Superadmin** accounts both in-app and via email.

### Operational Subsystems
- **Customer Management:** Directory of client records, search/filtering, payment term assignments, and safe soft-deletes with instant restore.
- **Product Master & Price History:** Prefix-based SKU auto-numbering (starting at `000` per new prefix or incrementing from the last suffix), append-only price history rows, USD (`$`) currency formatting, and transactional `get_price_as_of` effective pricing functions.
- **Human Resources (HR):** Departments, Job classifications, Employee rosters, and a merged **Job History** modal on each employee (showing career/salary history, actions, and admin-only Status & Stamp).
- **Sales & Orders:** Multi-line order creation, atomic header + line writes, and auto-generated sequence primary keys.
- **Receipts & Payments:** Open balance assertions, row-locked payment postings, and official receipt logging.
- **Analytics & Reports:** Executive summaries, top customers, product sales metrics, and staff rosters gated by granular report codes.
- **System Governance & RBAC:** Role assignment (`superadmin`, `admin`, `user`), module and granular rights checkboxes, and a real-time **Role Preview Simulator**.
- **Universal Design & HCI:** Dark/Light themes, high-contrast palette, reduced motion, typography scaling, density toggles, and customizable company seals.

---

## 3. Installation & Setup Guide

### Prerequisites
- [Node.js](https://nodejs.org/) v18.0.0 or higher
- [npm](https://www.npmjs.com/) v9.0.0 or higher
- [Git](https://git-scm.com/)
- A free hosted [Supabase](https://supabase.com/) project

### 1. Clone the Repository
```bash
git clone https://github.com/your-username/Hope-Inc-ERP-proj.git
cd Hope-Inc-ERP-proj
```

### 2. Install Project Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Create a `.env.local` file in the root directory:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```
> **Note:** Never commit `.env.local` or expose your Supabase `service_role` secret key.

### 4. Apply Database Migrations
Migrations are stored in order in `supabase/migrations/`:
```bash
# Preview migrations against your linked Supabase project
npx supabase db push --dry-run

# Apply all database migrations to your project
npx supabase db push
```

### 5. Run the Local Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 6. Run Quality & Testing Gates
```bash
# Run unit & schema validation tests (Vitest)
npm run test:unit

# Run TypeScript strict type-checking
npm run lint

# Build production bundle
npm run build
```

---

## 4. Supabase Email Configuration Guide

To ensure that Supabase dispatches a clean **6-digit numeric OTP code** (instead of a plain magic link), configure the following in your **Supabase Dashboard**:

### A. Auth Settings
1. Navigate to **Authentication** $\rightarrow$ **Providers** $\rightarrow$ **Email**.
2. Ensure **Enable Email provider** is **ON**.
3. Ensure **Confirm email** is **ON**.
4. Set **OTP expiry** to `60` seconds (or `300` seconds if preferred).

### B. Email Templates
Navigate to **Authentication** $\rightarrow$ **Email Templates** and update the templates below:

#### 1. "Confirm signup" (Signup Verification OTP)
```html
<h2>Confirm your email address</h2>
<p>Thank you for registering with Hope, Inc. ERP.</p>
<p>Your 6-digit verification code is:</p>
<p style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #1F5B34; background: #FAF7F0; padding: 12px; border-radius: 8px; display: inline-block;">
  {{ .Token }}
</p>
<p>This code is valid for 60 seconds.</p>
<p>Or verify directly by clicking the link below:</p>
<p><a href="{{ .ConfirmationURL }}" style="color: #1F5B34; font-weight: bold;">Confirm Email Address</a></p>
```

#### 2. "Reset password" (Password Recovery OTP)
```html
<h2>Reset your password</h2>
<p>We received a request to reset your password for Hope, Inc. ERP.</p>
<p>Your 6-digit password reset OTP is:</p>
<p style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #800000; background: #FAF7F0; padding: 12px; border-radius: 8px; display: inline-block;">
  {{ .Token }}
</p>
<p>This code expires shortly. If you did not request this, you can safely ignore this email.</p>
<p>Alternatively, click the link below to reset your password:</p>
<p><a href="{{ .ConfirmationURL }}" style="color: #1F5B34; font-weight: bold;">Reset Password Link</a></p>
```

#### 3. "Magic Link" / Reauthentication
```html
<h2>Your Verification Code</h2>
<p>Use the 6-digit security code below to complete sign-in:</p>
<p style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #1F5B34; background: #FAF7F0; padding: 12px; border-radius: 8px; display: inline-block;">
  {{ .Token }}
</p>
<p>Or continue with this one-time link:</p>
<p><a href="{{ .ConfirmationURL }}">Sign In to Portal</a></p>
```

---

## 5. Team Credits

Developed by **The bAI Group (3BSCS-2)**:

| Role | Name | Responsibilities |
| :--- | :--- | :--- |
| **Scrum Master** | **John Patrick Narvasa** | Sprint backlog, user stories, task dependency tracking, and agile rituals |
| **UI/UX Designer** | **Nathaniel Ashley Ellacer** | HCI accessibility, typography, design tokens, color palette, and user journeys |
| **Database Administrator** | **Keith Marlou Aldueza** | PostgreSQL schema, RLS policies, migrations, DB sequences, views, and audit triggers |
| **Developer & Tester** | **Ivan Abduhadi** | Next.js Server Actions, Supabase client/server auth, unit tests, and CI/CD pipelines |

---

*Hope, Inc. ERP — Built for educational excellence, rigorous audit compliance, and software engineering integrity.*
