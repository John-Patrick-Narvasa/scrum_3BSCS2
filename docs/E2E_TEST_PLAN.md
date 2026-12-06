# Hope, Inc. ERP — Enhanced E2E Test Plan & Edge-Case Matrix

> **Role:** Tester (`tester.agent.md`)
> **Scope:** Full End-to-End (Playwright) verification across all account states (`anon`, `pending`, `blocked`, `user` [employee / manager], `admin`, `superadmin`) and all operational subsystems.
> **Principle:** Never test only as `superadmin`. Every module must verify **valid inputs**, **empty/missing required fields**, **invalid/boundary inputs**, **role-based UI + server action + RLS enforcement**, **soft delete with cascade/Read-more blocking details**, and **restore**.

---

## 1. Corrections to Outdated Criteria (Synced with Latest Codebase)

| Original Item | Latest Codebase Reality | Updated Test Requirement |
|---|---|---|
| **3. Login -> Google Auth -> CAPTCHA passed** | `login/page.tsx` and `register/page.tsx` were refactored (`w/o Captcha`). CAPTCHA is no longer used. | Verify **no CAPTCHA widget** blocks login/register; test Google OAuth button (`Continue with Google`) and Email/Password login directly. |
| **2–4. Pending user blocked from dashboard** | `dashboard/layout.tsx` allows `pending` accounts onto `/dashboard` in `[pending state]` with the **Pending Administrator Approval** banner; `blocked` accounts are redirected to `/auth/login?error=...`. | Verify `pending` user sees the Pending Banner, cannot access operational modules (403 / hidden sidebar), and `blocked` user is kicked back to `/auth/login`. |
| **8–12. HR, Product, Sales only** | Codebase also includes `/dashboard/hr/history` (Career & Salary History), `/dashboard/product/pricing`, `/dashboard/sales/payments` (Official Receipts & Balances), `/dashboard/reports` (7 reports), and **Audit Log** inside `/dashboard/admin/rights`. | Include dedicated E2E coverage for Payments, Reports, standalone Job History, and Audit Log. |
| **5. Settings** | Settings includes Theme (Light/Dark/System), High Contrast, Density, **Disable Animations & Transitions (Reduced Motion)**, Change Password, and **Google OAuth Set/Remove Password**. | Test all appearance/accessibility toggles (including `reduced-motion` persistence across pages) and password flows. |

---

## 2. Role & Account Matrix

| Account State | Role | Status | Expected Capabilities |
|---|---|---|---|
| `anon` | — | — | Can view `/`, `/auth/login`, `/auth/register`, `/auth/reset-password`, `/privacy`, `/terms`. Redirected to `/auth/login` on any `/dashboard*` route. |
| `pending` | `user` | `pending` | Can log in -> lands on `/dashboard` with **Pending Approval Banner**. Only Overview + Settings accessible. Direct URL to `/dashboard/customer`, `/dashboard/hr/*`, `/dashboard/product/*`, `/dashboard/sales/*`, `/dashboard/reports`, `/dashboard/admin/rights` shows **403 — Subsystem Permission Denied**. |
| `blocked` | `user` | `blocked` | Login or `/dashboard` access redirects to `/auth/login?error=Your+account+has+been+blocked+by+an+administrator.` |
| `user (employee)` | `user` | `active` | Limited rights (e.g., `CUST_VIEW`, `PROD_VIEW`, `EMP_VIEW` without `JHIST_VIEW`). Sees `ACTIVE` rows only, **no Status/Stamp columns**, **no Restore button**, **no Salary/Birthdate** without `JHIST_VIEW`, **no Role Switcher**. |
| `user (manager)` | `user` | `active` | Broader module rights (`*_ADD`, `*_EDIT`, `*_DEL`, `JHIST_VIEW`, `REP_*`), still `user` role: **no Status/Stamp columns**, **no Admin/RBAC**, **no Role Switcher**. |
| `admin` | `admin` | `active` | Sees `All / Active / Inactive` filter, Status & Stamp columns, Restore button, RBAC `/dashboard/admin/rights` (cannot see/edit `superadmin` accounts, no Audit Log, **no Role Switcher**). |
| `superadmin` | `superadmin` | `active` | Full access: **Role Switcher** (`ACTUAL`, `USER`, `HR_ADMIN`, `CUST_ADMIN`, `PROD_ADMIN`, `SALES_ADMIN`, `ADMIN`, `SUPERADMIN`), RBAC + Audit Log, last-superadmin guard. |

---

## 3. Detailed Test Criteria & Edge Cases (Input / Empty / Invalid)

### Area 1: Homepage (`/`)
- **Valid:** Hero banner, `LogoSeal`, `HOPE Inc.` brand, `Create Account` & `Sign In` links, `Access System Portal` & `Register for Access` CTAs, 6 subsystem cards, governance section, footer.
- **Theme & Motion:** Dark mode toggle switches `.dark` on `<html>` and persists in `localStorage.hope_theme`; `hope_reduced_motion` disables animations on `/` as well as `/dashboard`.

### Area 2: Registration (`/auth/register`)
- **Leave Empty (Required):** Empty `firstName`, `lastName`, `email`, `password`, `confirmPassword` -> HTML5/client or Zod blocks submission; no OTP step shown.
- **Invalid Inputs / Edge Cases:**
  - `firstName` or `lastName` < 2 chars -> `"First name must be at least 2 characters"`.
  - Disposable/unrecognized email domain (e.g., `user@tempmail.xyz` or `user@example.com`) -> rejected by `realEmailSchema` (`ALLOWED_EMAIL_DOMAINS` only: `gmail.com`, `neu.edu.ph`, `outlook.com`, `hotmail.com`, `yahoo.com`, `icloud.com`, `live.com`, `proton.me`, `protonmail.com`).
  - Weak password (`"pass"`, `"lowercase1"`, `"UPPERCASE1"`, `"NoNumbers!"`) -> rejected by `passwordRules` (min 8, 1 upper, 1 lower, 1 digit) and `PasswordRequirementTooltip` shows live checklist.
  - Mismatched `confirmPassword` -> `"Passwords don't match"`.
  - Duplicate existing email -> clear error, no duplicate user created.
  - **OTP Edge Cases:** Empty OTP, non-numeric (`"abcdef"`), < 6 digits (`"123"`), expired/wrong 6-digit OTP (`"000000"`) -> error alert; 60s countdown + Resend button.
- **Valid Flow:** Valid inputs -> OTP screen -> valid 6-digit OTP -> account created as `user` + `pending` -> login -> lands on `/dashboard` with Pending Banner.

### Area 3: Login & Google OAuth (`/auth/login`)
- **Leave Empty:** Empty email or empty password -> prevented / `"Password is required"`.
- **Invalid Inputs / Edge Cases:**
  - Malformed email (`"notanemail"`) -> `"Please enter a valid email address"`.
  - Wrong password / non-existent email -> generic invalid credentials error (no account enumeration).
  - `blocked` account login -> error banner on `/auth/login`.
  - URL `?error=...` or `?message=...` query params render alert banner cleanly.
  - Verify **no CAPTCHA** blocks form submission.
- **Google OAuth (`Path B`):** `Continue with Google` button visible, enabled, initiates OAuth flow (`flow=login` on `/auth/login`, `flow=register` on `/auth/register`).
- **Valid Flow:** Each role (`pending`, `user`, `admin`, `superadmin`) logs in and lands on `/dashboard` with expected role badge & permissions.

### Area 4: Reset & Change Password (`/auth/reset-password` & `/dashboard/settings`)
- **Reset Password (`/auth/reset-password`) — 3 Steps:**
  - Step 1 (Email): Empty email, malformed email, unregistered email -> error; registered email -> advances to Step 2 (`otp`) with 60s timer.
  - Step 2 (OTP): Empty, `< 6` digits, non-numeric, wrong OTP -> error; valid OTP -> advances to Step 3 (`new-password`).
  - Step 3 (New Password): Weak password, mismatched confirm password -> error; valid matching password -> redirects to `/auth/login` with success message.
- **Change Password (`/dashboard/settings`):**
  - Wrong `currentPassword` -> error + reveals **"Proceed to Forget Password"** link (`/auth/reset-password?email=...`).
  - `newPassword === currentPassword` -> `"New password cannot be the same as your current password"`.
  - Mismatched `confirmPassword` or weak password -> error.
  - Valid change -> success alert; login with new password succeeds.
  - Google-only user (`!hasPassword`): shows `Set Initial Account Password` form; user with Google + password sees `Remove Password` confirmation.

### Area 5: Dashboard, Role Previewer, KPIs & Settings (`/dashboard`, `/dashboard/settings`)
- **Role-specific Dashboard:**
  - `superadmin`: Role Switcher (`#role-switcher`) visible in Navbar; switching to `USER` / `HR_ADMIN` / `CUST_ADMIN` / `PROD_ADMIN` / `SALES_ADMIN` / `ADMIN` updates visible sidebar items, KPI cards, and shows `Preview: <ROLE>` badge.
  - `admin` & `user`: Role Switcher **NOT** rendered in DOM.
  - KPI Cards: Customers, Products, Open Orders, Total Revenue hidden/shown per `canViewCust`, `canViewProd`, `canViewOrders`, `canViewFinance`; Revenue chart filter (`By Year`, `By Month`, `All Years`) updates values without NaN.
- **Settings (`/dashboard/settings`):**
  - Theme (`Light (Parchment)`, `Dark (Pine Moss)`, `System Default`) toggles `.dark` on `<html>` and persists across reload.
  - `High Contrast Mode` toggles `.high-contrast` on `<html>`.
  - `Typography & Table Density` (`compact`, `normal`, `comfortable`) updates `html[data-density]`.
  - `Disable Animations & Transitions (Reduced Motion)` toggles `.reduced-motion` on `<html>` and persists across navigation to `/`, `/dashboard`, etc.

### Area 6: RBAC & Audit Log (`/dashboard/admin/rights`)
- **Access Control:**
  - `user` (employee/manager) & `pending`: Sidebar link hidden; direct navigation shows 403 Permission Denied.
  - `admin`: Can view/filter (`All`, `Active`, `Pending`, `Blocked`), search, approve pending users, block/unblock users, open Permissions modal (checkboxes grouped by 6 modules + All/None toggles), **cannot** see or edit `superadmin` accounts, **cannot** view Audit Log.
  - `superadmin`: Sees all accounts including `superadmin`, can change roles, cannot demote/block the **last active superadmin** (server/DB refuses), can view Audit Log.
- **Edge Cases:** Opening Permissions modal on a `pending` or `blocked` user -> refused with `"Cannot edit permissions: User account is PENDING/BLOCKED. Please approve the user first."`

### Area 7: Customer Subsystem (`/dashboard/customer`)
- **Role Columns:**
  - `user`: No `Status` filter dropdown, no `Status` column, no `Stamp` column, no `Restore` button, only `ACTIVE` rows.
  - `admin` / `superadmin`: `All / Active / Inactive` filter, `Status` & `Stamp` columns visible, shaded `INACTIVE` rows with `Restore`.
- **Input / Empty / Invalid Edge Cases:**
  - Empty `custName` or `< 2` chars (`"A"`) -> error.
  - Empty `address` or `< 5` chars (`"123"`) -> error.
  - `payTerms` must be `COD`, `30D`, or `45D`.
- **CRUD + Soft Delete Cascade:**
  - Create -> appears in list -> Edit -> updated values persisted -> Soft Delete on customer **with active sales** -> blocked with error + **"Read more"** button showing specific related sales rows -> Soft Delete on customer **with no active sales** -> marked `INACTIVE` -> Restore -> marked `ACTIVE`.

### Area 8: HR — Employee (`/dashboard/hr/employees`)
- **Role Columns & Privacy (RA 10173):**
  - `user` without `JHIST_VIEW`: Birthdate & Salary in Job History timeline **masked/hidden**.
  - `user` with `JHIST_VIEW` / `admin` / `superadmin`: Sensitive fields visible; `admin`/`superadmin` see `Status` & `Stamp`.
- **Input / Empty / Invalid Edge Cases:**
  - Empty `firstName`, `lastName`, `birthDate`, `hireDate` -> error.
  - Under-18 at hire date (`hireDate - birthDate < 18 years`) -> `"Employee must be at least 18 years old relative to hire date"`.
  - `sepDate < hireDate` -> `"Separation date cannot precede hire date"`.
  - Leaving `sepDate` empty -> valid (`null`, currently employed).
- **Job History Modal + CRUD + Soft Delete Cascade:**
  - Open Job History timeline modal -> expected columns (`Effective Date`, `Job`, `Department`, `Salary` if authorized).
  - Soft Delete employee with active `jobhistory` or `sales` -> blocked with **"Read more"** relational details; employee without active children -> `INACTIVE` -> Restore -> `ACTIVE`.

### Area 9: HR — Department (`/dashboard/hr/departments`)
- **Role Columns:** `user` (no `Status`/`Stamp`); `admin`/`superadmin` (with `Status`/`Stamp` & `Restore`).
- **Input / Empty / Invalid Edge Cases:**
  - Empty `deptCode` or `< 2` chars / `> 10` chars -> error; lowercase auto-uppercased.
  - Empty `deptName` or `< 2` chars -> error.
  - Duplicate `deptCode` -> error.
- **CRUD + Soft Delete Cascade:** Create -> Edit `deptName` -> Soft Delete (blocked with **"Read more"** if active `jobhistory` exists, otherwise `INACTIVE`) -> Restore.

### Area 10: HR — Job (`/dashboard/hr/jobs`)
- **Role Columns:** `user` (no `Status`/`Stamp`); `admin`/`superadmin` (with `Status`/`Stamp` & `Restore`).
- **Input / Empty / Invalid Edge Cases:**
  - Empty `jobCode` or `< 2` chars / `> 10` chars -> error.
  - Empty `jobDesc` or `< 2` chars -> error.
  - Duplicate `jobCode` -> error.
- **CRUD + Soft Delete Cascade:** Create -> Edit `jobDesc` -> Soft Delete (blocked with **"Read more"** if active `jobhistory` exists) -> Restore.

### Area 11: HR — Career & Salary History (`/dashboard/hr/history`)
- **Role & Privacy:** Requires `JHIST_VIEW`/`ADD`/`EDIT`/`DEL`.
- **Edge Cases:** Empty `empNo`, `jobCode`, `deptCode`, `effDate`, or `salary <= 0` / non-numeric -> error; duplicate `(empNo, effDate)` -> error.

### Area 12: Product Subsystem (`/dashboard/product/catalog` & `/dashboard/product/pricing`)
- **Role Columns:** `user` (no `Status`/`Stamp`); `admin`/`superadmin` (with `Status`/`Stamp` & `Restore`).
- **Input / Empty / Invalid Edge Cases:**
  - Empty `prodCode` / `description` (`< 2` chars) -> error.
  - `unit` restricted to `pc`, `ea`, `mtr`, `pkg`, `ltr`.
  - Pricing Modal: empty `effDate`, `unitPrice <= 0` (`0`, `-10`), or backdated price that alters an existing sale -> rejected.
  - Product with no price history displays clear `"No price"` / `N/A` indicator (not `₱0.00`).
- **CRUD + Pricing Modal + Soft Delete Cascade:** Create product -> open Pricing Modal -> add price -> Edit product -> Soft Delete (blocked with **"Read more"** if active `salesdetail` or `pricehist` exists) -> Restore.

### Area 13: Sales, Payments & Reports (`/dashboard/sales/orders`, `/dashboard/sales/payments`, `/dashboard/reports`)
- **Sales Orders (`/dashboard/sales/orders`):**
  - Role Columns: `user` (no `Status`/`Stamp`); `admin`/`superadmin` (with `Status`/`Stamp` & `Restore`).
  - **New Order Modal Edge Cases:**
    - Empty `salesDate`, `custNo`, `empNo` -> error.
    - 0 line items -> `"At least one product line item is required"`.
    - Duplicate product in two lines -> `"Duplicate products in line items are not allowed; combine quantities instead."`
    - Quantity `0`, `-5`, `1.5` (non-integer), or `> 100000` -> rejected.
    - `transNo` is auto-generated & read-only.
  - **CRUD + Inspect Modal + Soft Delete Cascade:** Create order -> Inspect order lines modal -> Edit header/lines -> Soft Delete (blocked with **"Read more"** if active `salesdetail`/`payment` exists) -> Restore.
- **Payments (`/dashboard/sales/payments`):**
  - Empty `transNo`, `payDate`, `amount <= 0` -> error; `amount > open balance` -> overpayment rejected by locked RPC; `payMode` ∈ `CASH | CREDIT | CHECK`.
- **Reports (`/dashboard/reports`):**
  - Gated by `REP_*` rights (`EMPLOYEE_JOB_HISTORY` also requires `JHIST_VIEW`); Print button present; Top Customers & Top Products totals reconcile over the same date range.
