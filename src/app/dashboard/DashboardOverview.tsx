'use client'

import React, { useState, useMemo } from 'react'
import Link from 'next/link'
import {
  Users,
  Package,
  ShoppingCart,
  TrendingUp,
  ArrowUpRight,
  Calendar,
  Building2,
  Briefcase,
  UserCheck,
  PieChart as PieChartIcon,
  Award,
  BarChart3,
} from 'lucide-react'

interface MonthlyPoint {
  month: string
  revenue: number
  orders: number
}

interface YearlyPoint {
  year: string
  revenue: number
  orders: number
}

interface RawSale {
  salesdate: string
  total_amount: number
}

interface Props {
  displayName: string
  role?: string
  accountStatus?: string
  previewPreset?: string
  rights?: string[]
  canViewCust?: boolean
  canViewProd?: boolean
  canViewHr?: boolean
  canViewOrders?: boolean
  canViewFinance?: boolean
  canViewTopCustomers?: boolean
  canViewTopProducts?: boolean
  customersCount: number
  productsCount: number
  openOrdersCount: number
  totalRevenue: number
  activeEmployeesCount?: number
  separatedEmployeesCount?: number
  departmentsCount?: number
  jobsCount?: number
  monthlyData: MonthlyPoint[]
  yearlyData: YearlyPoint[]
  rawSales?: RawSale[]
  productUnitDist?: { label: string; value: number }[]
  productCategoryDist?: { label: string; value: number }[]
  customerTermsDist?: { label: string; value: number }[]
  topCustomers?: {
    custno: string
    custname: string
    payterm: string
    total_sales: number
    total_paid: number
    total_balance: number
  }[]
  topProducts?: {
    prodcode: string
    description: string
    unit: string
    totalQty: number
    totalRevenue: number
  }[]
  departmentStats?: { deptcode: string; deptname: string; headcount: number }[]
  jobStats?: { jobcode: string; jobdesc: string; headcount: number }[]
  employeeGenderStats?: { male: number; female: number }
  recentEmployees?: {
    empno: string
    name: string
    gender: string
    hiredate: string
    sepdate: string | null
    currentJob: string | null
    currentDept: string | null
  }[]
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

const PIE_COLORS = ['#1F5B34', '#3F7D4E', '#E8B923', '#7A2131', '#2563EB', '#0D9488']

function parseYmd(dateStr: string): { year: string; monthIdx: number; day: number } | null {
  const parts = String(dateStr || '').split('T')[0].split('-')
  if (parts.length !== 3) return null
  const year = parts[0]
  const monthIdx = Number(parts[1]) - 1
  const day = Number(parts[2])
  if (!year || isNaN(monthIdx) || isNaN(day) || monthIdx < 0 || monthIdx > 11) return null
  return { year, monthIdx, day }
}

export default function DashboardOverview({
  displayName,
  role = 'user',
  accountStatus = 'active',
  previewPreset = 'ACTUAL',
  rights = [],
  canViewCust = true,
  canViewProd = true,
  canViewHr = false,
  canViewOrders = true,
  canViewFinance = true,
  canViewTopCustomers = false,
  canViewTopProducts = false,
  customersCount,
  productsCount,
  openOrdersCount,
  totalRevenue,
  activeEmployeesCount = 0,
  separatedEmployeesCount = 0,
  departmentsCount = 0,
  jobsCount = 0,
  yearlyData,
  rawSales = [],
  productUnitDist = [],
  productCategoryDist = [],
  customerTermsDist = [],
  topCustomers = [],
  topProducts = [],
  departmentStats = [],
  jobStats = [],
  employeeGenderStats = { male: 0, female: 0 },
  recentEmployees = [],
}: Props) {
  const isAllAdmin = role === 'superadmin' || role === 'admin'

  // Determine clear admin-type label for the view
  const adminTypeLabel = useMemo(() => {
    if (accountStatus === 'pending') return 'Pending Approval Account'
    if (role === 'superadmin') return 'Superadmin — All Enterprise Analytics'
    if (role === 'admin') return 'System Admin — Full Operations'
    if (previewPreset === 'HR_ADMIN' || (canViewHr && !canViewCust && !canViewProd && !canViewFinance)) {
      return 'HR Admin Analytics'
    }
    if (previewPreset === 'CUST_ADMIN' || (canViewCust && !canViewHr && !canViewProd && !canViewFinance)) {
      return 'Customer Admin Analytics'
    }
    if (previewPreset === 'PROD_ADMIN' || (canViewProd && !canViewHr && !canViewCust && !canViewFinance)) {
      return 'Product Admin Analytics'
    }
    if (previewPreset === 'SALES_ADMIN' || (canViewFinance && !canViewHr)) {
      return 'Sales & Billing Admin Analytics'
    }
    if (rights.length === 0) return 'Standard User (No Module Rights)'
    return 'Custom Departmental View'
  }, [accountStatus, role, previewPreset, canViewHr, canViewCust, canViewProd, canViewFinance, rights.length])

  // Extract all available years from raw sales
  const availableYears = useMemo(() => {
    const yearsSet = new Set<string>()
    rawSales.forEach((s) => {
      const parsed = parseYmd(s.salesdate)
      if (parsed && Number(parsed.year) > 1990) yearsSet.add(parsed.year)
    })
    yearlyData.forEach((y) => {
      if (y.year && !isNaN(Number(y.year))) yearsSet.add(y.year)
    })
    if (yearsSet.size === 0) {
      yearsSet.add(String(new Date().getFullYear()))
    }
    return Array.from(yearsSet).sort().reverse()
  }, [rawSales, yearlyData])

  const defaultYear = availableYears[0] || String(new Date().getFullYear())
  const defaultMonth = useMemo(() => {
    const monthsInDefaultYear = rawSales
      .map((s) => parseYmd(s.salesdate))
      .filter((p): p is NonNullable<typeof p> => Boolean(p && p.year === defaultYear))
      .map((p) => p.monthIdx)
    if (monthsInDefaultYear.length > 0) {
      return Math.max(...monthsInDefaultYear)
    }
    return new Date().getMonth()
  }, [rawSales, defaultYear])

  const [filterMode, setFilterMode] = useState<'by-year' | 'by-month' | 'all-years'>('by-year')
  const [selectedYear, setSelectedYear] = useState<string>(defaultYear)
  const [selectedMonth, setSelectedMonth] = useState<number>(defaultMonth)
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  const [pieMode, setPieMode] = useState<'unit' | 'category'>('unit')
  const [hoveredPieIdx, setHoveredPieIdx] = useState<number | null>(null)

  // Compute accurate chart points strictly from real database records (no synthetic demo curves)
  const { chartPoints, periodRevenue, periodOrders } = useMemo(() => {
    if (filterMode === 'by-year') {
      const monthBuckets = MONTH_SHORT.map((m, idx) => ({
        label: m,
        subLabel: `${MONTH_NAMES[idx]} ${selectedYear}`,
        revenue: 0,
        orders: 0,
      }))

      let totalRev = 0
      let totalOrd = 0

      rawSales.forEach((s) => {
        const parsed = parseYmd(s.salesdate)
        if (parsed && parsed.year === selectedYear) {
          const amt = Number(s.total_amount || 0)
          monthBuckets[parsed.monthIdx].revenue += amt
          monthBuckets[parsed.monthIdx].orders += 1
          totalRev += amt
          totalOrd += 1
        }
      })

      return { chartPoints: monthBuckets, periodRevenue: totalRev, periodOrders: totalOrd }
    } else if (filterMode === 'by-month') {
      const yearNum = Number(selectedYear) || new Date().getFullYear()
      const daysInMonth = new Date(yearNum, selectedMonth + 1, 0).getDate()
      const dayBuckets = Array.from({ length: daysInMonth }, (_, i) => ({
        label: `${i + 1}`,
        subLabel: `${MONTH_SHORT[selectedMonth]} ${i + 1}, ${selectedYear}`,
        revenue: 0,
        orders: 0,
      }))

      let totalRev = 0
      let totalOrd = 0

      rawSales.forEach((s) => {
        const parsed = parseYmd(s.salesdate)
        if (parsed && parsed.year === selectedYear && parsed.monthIdx === selectedMonth) {
          const dIdx = parsed.day - 1
          if (dIdx >= 0 && dIdx < daysInMonth) {
            const amt = Number(s.total_amount || 0)
            dayBuckets[dIdx].revenue += amt
            dayBuckets[dIdx].orders += 1
            totalRev += amt
            totalOrd += 1
          }
        }
      })

      return { chartPoints: dayBuckets, periodRevenue: totalRev, periodOrders: totalOrd }
    } else {
      let totalRev = 0
      let totalOrd = 0
      const yearPoints = availableYears
        .slice()
        .reverse()
        .map((y) => {
          const match = yearlyData.find((yd) => yd.year === y)
          const rev = match?.revenue ?? 0
          const ord = match?.orders ?? 0
          totalRev += rev
          totalOrd += ord
          return {
            label: y,
            subLabel: `Full Year ${y}`,
            revenue: rev,
            orders: ord,
          }
        })

      return { chartPoints: yearPoints, periodRevenue: totalRev, periodOrders: totalOrd }
    }
  }, [filterMode, selectedYear, selectedMonth, rawSales, yearlyData, availableYears])

  const maxRevenue = Math.max(...chartPoints.map((p) => p.revenue), 1000)
  const avgOrderValue = periodOrders > 0 ? periodRevenue / periodOrders : 0

  // Line Chart dimensions
  const chartHeight = 220
  const chartWidth = 720
  const paddingX = 50
  const paddingY = 30
  const graphWidth = chartWidth - paddingX * 2
  const graphHeight = chartHeight - paddingY * 2

  const points = chartPoints.map((pt, idx) => {
    const x =
      chartPoints.length > 1
        ? paddingX + (idx / (chartPoints.length - 1)) * graphWidth
        : chartWidth / 2
    const y = chartHeight - paddingY - (pt.revenue / maxRevenue) * graphHeight
    return { x, y, ...pt }
  })

  const pathD =
    points.length > 0
      ? points.reduce((acc, curr, idx) => (idx === 0 ? `M ${curr.x} ${curr.y}` : `${acc} L ${curr.x} ${curr.y}`), '')
      : ''

  const areaD =
    points.length > 0
      ? `${pathD} L ${points[points.length - 1].x} ${chartHeight - paddingY} L ${points[0].x} ${chartHeight - paddingY} Z`
      : ''

  // Pie Chart data
  const activePieData = pieMode === 'unit' ? productUnitDist : productCategoryDist
  const pieTotal = activePieData.reduce((acc, s) => acc + s.value, 0)
  const pieRadius = 56
  const pieCirc = 2 * Math.PI * pieRadius

  const maxCustSales = Math.max(...topCustomers.map((c) => c.total_sales), 1)
  const maxProdRev = Math.max(...topProducts.map((p) => p.totalRevenue), 1)
  const maxDeptHead = Math.max(...departmentStats.map((d) => d.headcount), 1)
  const maxJobHead = Math.max(...jobStats.map((j) => j.headcount), 1)

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* 1. Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal-text dark:text-dark-text tracking-tight">
              Hello, {displayName}
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-mono font-semibold bg-emerald-100 text-primary-green dark:bg-emerald-950/40 dark:text-leaf-green border border-leaf-green/30">
              Role: {role.toUpperCase()}
            </span>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-banana-gold/40">
              {adminTypeLabel}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-text dark:text-dark-muted mt-0.5">
            Hope, Inc. ERP Enterprise Overview • Real-time role-scoped analytics &amp; departmental metrics
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canViewOrders && (
            <Link
              href="/dashboard/sales/orders"
              className="px-3.5 py-2 bg-primary-green hover:bg-primary-hover text-white rounded-lg text-xs font-bold transition shadow-sm inline-flex items-center gap-1.5"
            >
              <span>Sales Orders</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          )}
          {canViewCust && (
            <Link
              href="/dashboard/customer"
              className="px-3.5 py-2 bg-[#FAF7F0] dark:bg-dark-bg border border-gray-300 dark:border-dark-border text-charcoal-text dark:text-dark-text rounded-lg text-xs font-bold transition shadow-sm inline-flex items-center gap-1.5"
            >
              <span>Customers</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          )}
          {canViewHr && (
            <Link
              href="/dashboard/hr/employees"
              className="px-3.5 py-2 bg-[#FAF7F0] dark:bg-dark-bg border border-gray-300 dark:border-dark-border text-charcoal-text dark:text-dark-text rounded-lg text-xs font-bold transition shadow-sm inline-flex items-center gap-1.5"
            >
              <span>HR Directory</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>

      {/* 2. Role-Tailored KPI Metric Cards (Superadmin sees ALL; Admins see their respective domains) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Customers KPI */}
        {(isAllAdmin || canViewCust) && (
          <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-muted-text dark:text-dark-muted uppercase tracking-wider block">
                Active Customers
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-charcoal-text dark:text-dark-text tracking-tight">
                {canViewCust ? customersCount.toLocaleString() : 'N/A'}
              </div>
              {canViewCust && (
                <Link
                  href="/dashboard/customer"
                  className="text-[11px] font-medium text-leaf-green hover:underline inline-flex items-center gap-1 pt-0.5"
                >
                  <span>View Directory</span>
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              )}
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-primary-green dark:text-leaf-green flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
          </div>
        )}

        {/* Products KPI */}
        {(isAllAdmin || canViewProd) && (
          <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-muted-text dark:text-dark-muted uppercase tracking-wider block">
                Catalog Products
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-charcoal-text dark:text-dark-text tracking-tight">
                {canViewProd ? productsCount.toLocaleString() : 'N/A'}
              </div>
              {canViewProd && (
                <Link
                  href="/dashboard/product/catalog"
                  className="text-[11px] font-medium text-leaf-green hover:underline inline-flex items-center gap-1 pt-0.5"
                >
                  <span>Catalog &amp; Pricing</span>
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              )}
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-primary-green dark:text-leaf-green flex items-center justify-center">
              <Package className="w-6 h-6" />
            </div>
          </div>
        )}

        {/* Open Orders KPI */}
        {(isAllAdmin || canViewOrders) && (
          <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-muted-text dark:text-dark-muted uppercase tracking-wider block">
                Open Orders
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-charcoal-text dark:text-dark-text tracking-tight">
                {canViewOrders ? openOrdersCount.toLocaleString() : 'N/A'}
              </div>
              {canViewOrders && (
                <Link
                  href="/dashboard/sales/orders"
                  className="text-[11px] font-medium text-leaf-green hover:underline inline-flex items-center gap-1 pt-0.5"
                >
                  <span>Manage Orders</span>
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              )}
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-banana-gold flex items-center justify-center">
              <ShoppingCart className="w-6 h-6" />
            </div>
          </div>
        )}

        {/* Total Revenue KPI */}
        {(isAllAdmin || canViewFinance) && (
          <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-muted-text dark:text-dark-muted uppercase tracking-wider block">
                Total Revenue
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-charcoal-text dark:text-dark-text tracking-tight">
                {canViewFinance
                  ? `₱${totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  : 'N/A'}
              </div>
              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 pt-0.5">
                Verified Active Sales
              </span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-primary-green dark:text-leaf-green flex items-center justify-center">
              <TrendingUp className="w-6 h-6" />
            </div>
          </div>
        )}

        {/* HR KPIs (Visible to HR Admin & Superadmin/Admin) */}
        {(isAllAdmin || canViewHr) && (
          <>
            <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-muted-text dark:text-dark-muted uppercase tracking-wider block">
                  Active Employees
                </span>
                <div className="text-2xl sm:text-3xl font-extrabold text-charcoal-text dark:text-dark-text tracking-tight">
                  {activeEmployeesCount.toLocaleString()}
                </div>
                <span className="text-[11px] text-muted-text dark:text-dark-muted block">
                  {separatedEmployeesCount} separated
                </span>
              </div>
              <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-primary-green dark:text-leaf-green flex items-center justify-center">
                <UserCheck className="w-6 h-6" />
              </div>
            </div>

            <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-muted-text dark:text-dark-muted uppercase tracking-wider block">
                  Departments
                </span>
                <div className="text-2xl sm:text-3xl font-extrabold text-charcoal-text dark:text-dark-text tracking-tight">
                  {departmentsCount.toLocaleString()}
                </div>
                <Link
                  href="/dashboard/hr/departments"
                  className="text-[11px] font-medium text-leaf-green hover:underline inline-flex items-center gap-1 pt-0.5"
                >
                  <span>View Units</span>
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>
              <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-primary-green dark:text-leaf-green flex items-center justify-center">
                <Building2 className="w-6 h-6" />
              </div>
            </div>

            <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-muted-text dark:text-dark-muted uppercase tracking-wider block">
                  Job Classifications
                </span>
                <div className="text-2xl sm:text-3xl font-extrabold text-charcoal-text dark:text-dark-text tracking-tight">
                  {jobsCount.toLocaleString()}
                </div>
                <Link
                  href="/dashboard/hr/jobs"
                  className="text-[11px] font-medium text-leaf-green hover:underline inline-flex items-center gap-1 pt-0.5"
                >
                  <span>View Job Roles</span>
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>
              <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-banana-gold flex items-center justify-center">
                <Briefcase className="w-6 h-6" />
              </div>
            </div>
          </>
        )}
      </div>

      {/* 3. Sales & Revenue Trajectory Line Chart */}
      {canViewFinance && (
        <div className="p-5 sm:p-6 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-gray-100 dark:border-dark-border pb-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-primary-green dark:text-leaf-green" />
                <h2 className="text-base sm:text-lg font-bold text-charcoal-text dark:text-dark-text">
                  Revenue Trajectory &amp; Sales Volume
                </h2>
              </div>
              <p className="text-xs text-muted-text dark:text-dark-muted">
                Verified sales figures grouped accurately by year, month, or multi-year history.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center bg-gray-100 dark:bg-dark-bg p-1 rounded-lg border border-gray-200 dark:border-dark-border">
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode('by-year')
                    setHoveredIndex(null)
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition ${
                    filterMode === 'by-year'
                      ? 'bg-white dark:bg-dark-surface text-primary-green dark:text-leaf-green shadow-sm'
                      : 'text-muted-text dark:text-dark-muted hover:text-charcoal-text dark:hover:text-dark-text'
                  }`}
                >
                  By Year
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode('by-month')
                    setHoveredIndex(null)
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition ${
                    filterMode === 'by-month'
                      ? 'bg-white dark:bg-dark-surface text-primary-green dark:text-leaf-green shadow-sm'
                      : 'text-muted-text dark:text-dark-muted hover:text-charcoal-text dark:hover:text-dark-text'
                  }`}
                >
                  By Month in Year
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode('all-years')
                    setHoveredIndex(null)
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition ${
                    filterMode === 'all-years'
                      ? 'bg-white dark:bg-dark-surface text-primary-green dark:text-leaf-green shadow-sm'
                      : 'text-muted-text dark:text-dark-muted hover:text-charcoal-text dark:hover:text-dark-text'
                  }`}
                >
                  All Years
                </button>
              </div>

              {filterMode !== 'all-years' && (
                <div className="flex items-center gap-1.5 bg-gray-50 dark:bg-dark-bg px-2.5 py-1 border border-gray-200 dark:border-dark-border rounded-lg text-xs">
                  <span className="text-muted-text dark:text-dark-muted font-medium">Year:</span>
                  <select
                    value={selectedYear}
                    onChange={(e) => {
                      setSelectedYear(e.target.value)
                      setHoveredIndex(null)
                    }}
                    className="bg-transparent font-bold text-primary-green dark:text-leaf-green focus:outline-none cursor-pointer"
                  >
                    {availableYears.map((yr) => (
                      <option key={yr} value={yr} className="bg-white dark:bg-dark-surface text-charcoal-text dark:text-dark-text">
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {filterMode === 'by-month' && (
                <div className="flex items-center gap-1.5 bg-gray-50 dark:bg-dark-bg px-2.5 py-1 border border-gray-200 dark:border-dark-border rounded-lg text-xs">
                  <span className="text-muted-text dark:text-dark-muted font-medium">Month:</span>
                  <select
                    value={selectedMonth}
                    onChange={(e) => {
                      setSelectedMonth(Number(e.target.value))
                      setHoveredIndex(null)
                    }}
                    className="bg-transparent font-bold text-primary-green dark:text-leaf-green focus:outline-none cursor-pointer"
                  >
                    {MONTH_NAMES.map((mName, idx) => (
                      <option key={mName} value={idx} className="bg-white dark:bg-dark-surface text-charcoal-text dark:text-dark-text">
                        {mName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Period Stats Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-[#FAF7F0] dark:bg-dark-bg rounded-lg border border-gray-100 dark:border-dark-border text-xs">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-leaf-green" />
              <span className="font-semibold text-charcoal-text dark:text-dark-text">
                {filterMode === 'by-year'
                  ? `Year ${selectedYear} Monthly Trajectory`
                  : filterMode === 'by-month'
                  ? `${MONTH_NAMES[selectedMonth]} ${selectedYear} Daily Trajectory`
                  : 'All-Time Multi-Year Trend'}
              </span>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-mono">
              <div>
                <span className="text-muted-text dark:text-dark-muted">Period Revenue: </span>
                <span className="font-bold text-primary-green dark:text-leaf-green">
                  ₱{periodRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="hidden sm:block text-gray-300 dark:text-gray-700">•</div>
              <div>
                <span className="text-muted-text dark:text-dark-muted">Orders: </span>
                <span className="font-bold text-charcoal-text dark:text-dark-text">{periodOrders}</span>
              </div>
              <div className="hidden sm:block text-gray-300 dark:text-gray-700">•</div>
              <div>
                <span className="text-muted-text dark:text-dark-muted">Avg Order: </span>
                <span className="font-bold text-banana-gold">
                  ₱{avgOrderValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          <div className="relative w-full overflow-x-auto pt-2 pb-4">
            <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-56 select-none" preserveAspectRatio="none">
              <defs>
                <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1F5B34" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#E8B923" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const yVal = chartHeight - paddingY - ratio * graphHeight
                const labelVal = (ratio * maxRevenue).toLocaleString('en-US', { maximumFractionDigits: 0 })
                return (
                  <g key={ratio}>
                    <line
                      x1={paddingX}
                      y1={yVal}
                      x2={chartWidth - paddingX}
                      y2={yVal}
                      stroke="currentColor"
                      className="text-gray-200 dark:text-gray-800"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                    <text x={paddingX - 6} y={yVal + 3} textAnchor="end" className="text-[9px] fill-gray-400 dark:fill-gray-500 font-mono">
                      ₱{labelVal}
                    </text>
                  </g>
                )
              })}

              {areaD && <path d={areaD} fill="url(#areaGradient)" />}
              {pathD && (
                <path
                  d={pathD}
                  fill="none"
                  stroke="#1F5B34"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="dark:stroke-emerald-400"
                />
              )}

              {points.map((pt, idx) => {
                const isHovered = hoveredIndex === idx
                const showLabel =
                  points.length <= 15 || idx % Math.ceil(points.length / 15) === 0 || idx === points.length - 1

                return (
                  <g key={idx} className="cursor-pointer" onMouseEnter={() => setHoveredIndex(idx)}>
                    {isHovered && (
                      <line
                        x1={pt.x}
                        y1={paddingY}
                        x2={pt.x}
                        y2={chartHeight - paddingY}
                        stroke="#E8B923"
                        strokeWidth="1.5"
                        strokeDasharray="2 2"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? 6 : points.length > 20 ? 2.5 : 4}
                      fill={isHovered ? '#E8B923' : '#1F5B34'}
                      className="dark:fill-emerald-400 transition-all stroke-white dark:stroke-dark-surface"
                      strokeWidth={points.length > 20 ? 1 : 2}
                    />
                    {showLabel && (
                      <text
                        x={pt.x}
                        y={chartHeight - paddingY + 16}
                        textAnchor="middle"
                        className={`text-[9px] font-semibold ${
                          isHovered ? 'fill-primary-green dark:fill-leaf-green font-bold' : 'fill-gray-500 dark:fill-gray-400'
                        }`}
                      >
                        {pt.label}
                      </text>
                    )}
                  </g>
                )
              })}
            </svg>

            {hoveredIndex !== null && points[hoveredIndex] && (
              <div
                className="absolute pointer-events-none p-2.5 rounded-lg border border-gray-200 dark:border-dark-border bg-charcoal-text text-white text-xs shadow-lg space-y-0.5 -translate-x-1/2 -top-1 z-20"
                style={{ left: `${(points[hoveredIndex].x / chartWidth) * 100}%` }}
              >
                <div className="font-bold text-[#E8B923]">
                  {points[hoveredIndex].subLabel || points[hoveredIndex].label}
                </div>
                <div>
                  Revenue: ₱{points[hoveredIndex].revenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="text-[10px] text-gray-300">
                  Orders: {points[hoveredIndex].orders} transactions
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Product Distribution Pie Chart & Top Products Sales */}
      {(canViewProd || canViewTopProducts) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Product Distribution Pie Chart */}
          {canViewProd && (
            <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 dark:border-dark-border pb-3">
                <div className="flex items-center gap-2">
                  <PieChartIcon className="w-5 h-5 text-primary-green dark:text-leaf-green" />
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-charcoal-text dark:text-dark-text">
                      Product Distribution
                    </h2>
                    <p className="text-[11px] text-muted-text dark:text-dark-muted">
                      Active catalog breakdown by unit or product family
                    </p>
                  </div>
                </div>

                <div className="flex items-center bg-gray-100 dark:bg-dark-bg p-0.5 rounded-lg border border-gray-200 dark:border-dark-border text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setPieMode('unit')
                      setHoveredPieIdx(null)
                    }}
                    className={`px-2 py-1 rounded font-semibold transition ${
                      pieMode === 'unit'
                        ? 'bg-white dark:bg-dark-surface text-primary-green dark:text-leaf-green shadow-sm'
                        : 'text-muted-text'
                    }`}
                  >
                    By Unit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPieMode('category')
                      setHoveredPieIdx(null)
                    }}
                    className={`px-2 py-1 rounded font-semibold transition ${
                      pieMode === 'category'
                        ? 'bg-white dark:bg-dark-surface text-primary-green dark:text-leaf-green shadow-sm'
                        : 'text-muted-text'
                    }`}
                  >
                    By Family
                  </button>
                </div>
              </div>

              {pieTotal === 0 ? (
                <div className="py-10 text-center text-xs text-muted-text">No active catalog products found.</div>
              ) : (
                <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
                  <svg width="160" height="160" viewBox="0 0 160 160" className="shrink-0">
                    <circle cx="80" cy="80" r={pieRadius} fill="none" stroke="#E5E7EB" strokeWidth="22" />
                    {(() => {
                      let cum = 0
                      return activePieData.map((seg, idx) => {
                        const pct = seg.value / pieTotal
                        const dash = pct * pieCirc
                        const offset = -cum * pieCirc
                        cum += pct
                        const isHovered = hoveredPieIdx === idx
                        return (
                          <circle
                            key={seg.label}
                            cx="80"
                            cy="80"
                            r={pieRadius}
                            fill="none"
                            stroke={PIE_COLORS[idx % PIE_COLORS.length]}
                            strokeWidth={isHovered ? 26 : 22}
                            strokeDasharray={`${dash} ${pieCirc}`}
                            strokeDashoffset={offset}
                            transform="rotate(-90 80 80)"
                            className="cursor-pointer transition-all"
                            onMouseEnter={() => setHoveredPieIdx(idx)}
                            onMouseLeave={() => setHoveredPieIdx(null)}
                          />
                        )
                      })
                    })()}
                    <text x="80" y="76" textAnchor="middle" className="text-xl font-extrabold fill-charcoal-text dark:fill-white">
                      {hoveredPieIdx !== null && activePieData[hoveredPieIdx] ? activePieData[hoveredPieIdx].value : pieTotal}
                    </text>
                    <text x="80" y="92" textAnchor="middle" className="text-[10px] font-semibold uppercase fill-gray-500">
                      {hoveredPieIdx !== null && activePieData[hoveredPieIdx] ? activePieData[hoveredPieIdx].label : 'SKUs'}
                    </text>
                  </svg>

                  <div className="flex-1 space-y-2 w-full">
                    {activePieData.map((seg, idx) => {
                      const pct = Math.round((seg.value / pieTotal) * 1000) / 10
                      return (
                        <div
                          key={seg.label}
                          onMouseEnter={() => setHoveredPieIdx(idx)}
                          onMouseLeave={() => setHoveredPieIdx(null)}
                          className={`flex items-center justify-between text-xs p-1.5 rounded transition cursor-pointer ${
                            hoveredPieIdx === idx ? 'bg-emerald-50 dark:bg-emerald-950/30' : ''
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                            />
                            <span className="font-semibold text-charcoal-text dark:text-dark-text">{seg.label}</span>
                          </div>
                          <span className="font-mono text-muted-text dark:text-dark-muted">
                            {seg.value} ({pct}%)
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Top Products Sales */}
          {canViewTopProducts && (
            <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-dark-border pb-3">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-primary-green dark:text-leaf-green" />
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-charcoal-text dark:text-dark-text">
                      Top Products Sales
                    </h2>
                    <p className="text-[11px] text-muted-text dark:text-dark-muted">
                      Highest-revenue items ranked by verified sales lines
                    </p>
                  </div>
                </div>
                <Link href="/dashboard/reports" className="text-[11px] font-semibold text-leaf-green hover:underline">
                  Full Report →
                </Link>
              </div>

              {topProducts.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted-text">
                  No product sales line items available for your current rights.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {topProducts.slice(0, 6).map((p, idx) => {
                    const widthPct = Math.max(4, Math.round((p.totalRevenue / maxProdRev) * 100))
                    return (
                      <div key={p.prodcode} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="truncate font-medium text-charcoal-text dark:text-dark-text">
                            <span className="font-mono font-bold text-primary-green dark:text-leaf-green mr-1.5">
                              #{idx + 1} {p.prodcode}
                            </span>
                            <span>{p.description}</span>
                          </div>
                          <div className="font-mono font-bold text-primary-green dark:text-leaf-green shrink-0">
                            ₱{p.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-gray-100 dark:bg-dark-bg rounded-full overflow-hidden">
                            <div className="h-full bg-primary-green rounded-full" style={{ width: `${widthPct}%` }} />
                          </div>
                          <span className="text-[10px] font-mono text-muted-text w-20 text-right">
                            {p.totalQty.toLocaleString()} {p.unit}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 5. Top Customers & Customer Payment Terms Analytics */}
      {(canViewTopCustomers || canViewCust) && (
        <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 dark:border-dark-border pb-3">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-banana-gold" />
              <div>
                <h2 className="text-sm sm:text-base font-bold text-charcoal-text dark:text-dark-text">
                  Top Customers &amp; Account Receivables
                </h2>
                <p className="text-[11px] text-muted-text dark:text-dark-muted">
                  Top revenue-generating customer accounts and payment term mix
                </p>
              </div>
            </div>

            {customerTermsDist.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                {customerTermsDist.map((t) => (
                  <span
                    key={t.label}
                    className="px-2 py-0.5 rounded-full bg-[#FAF7F0] dark:bg-dark-bg border border-gray-200 dark:border-dark-border font-semibold text-charcoal-text dark:text-dark-text"
                  >
                    {t.label}: {t.value}
                  </span>
                ))}
              </div>
            )}
          </div>

          {topCustomers.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-text">
              {canViewTopCustomers
                ? 'No customer sales volume recorded yet.'
                : 'Customer sales ledger requires Sales/Reports permission.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {topCustomers.slice(0, 8).map((c, idx) => {
                const widthPct = Math.max(4, Math.round((c.total_sales / maxCustSales) * 100))
                return (
                  <div
                    key={c.custno}
                    className="p-3 rounded-lg border border-gray-100 dark:border-dark-border bg-[#FAF7F0]/50 dark:bg-dark-bg/50 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="truncate font-semibold text-charcoal-text dark:text-dark-text">
                        <span className="font-mono text-primary-green dark:text-leaf-green mr-1.5">
                          #{idx + 1} {c.custno}
                        </span>
                        <span>{c.custname}</span>
                      </div>
                      <span className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-dark-border font-mono text-[10px]">
                        {c.payterm}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-gray-200 dark:bg-dark-border rounded-full overflow-hidden">
                      <div className="h-full bg-leaf-green rounded-full" style={{ width: `${widthPct}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-primary-green dark:text-leaf-green font-bold">
                        Sales: ₱{c.total_sales.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </span>
                      <span className="text-muted-text">
                        Paid: ₱{c.total_paid.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </span>
                      <span className={c.total_balance > 0 ? 'text-amber-700 dark:text-amber-400 font-semibold' : 'text-emerald-600'}>
                        Bal: ₱{c.total_balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* 6. HR Workforce Analytics: Employees, Departments & Jobs */}
      {canViewHr && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Departments Headcount */}
            <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-dark-border pb-3">
                <div className="flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-primary-green dark:text-leaf-green" />
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-charcoal-text dark:text-dark-text">
                      Departments Staffing Breakdown
                    </h2>
                    <p className="text-[11px] text-muted-text dark:text-dark-muted">
                      Active employees by current effective department assignment
                    </p>
                  </div>
                </div>
                <Link href="/dashboard/hr/departments" className="text-[11px] font-semibold text-leaf-green hover:underline">
                  Manage →
                </Link>
              </div>

              {departmentStats.length === 0 ? (
                <div className="py-6 text-center text-xs text-muted-text">No active departments found.</div>
              ) : (
                <div className="space-y-2.5">
                  {departmentStats.map((d) => {
                    const widthPct = Math.max(4, Math.round((d.headcount / maxDeptHead) * 100))
                    return (
                      <div key={d.deptcode} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-charcoal-text dark:text-dark-text">
                            <span className="font-mono font-bold text-primary-green dark:text-leaf-green mr-1.5">
                              {d.deptcode}
                            </span>
                            {d.deptname}
                          </span>
                          <span className="font-mono font-bold text-charcoal-text dark:text-dark-text">
                            {d.headcount} staff
                          </span>
                        </div>
                        <div className="w-full h-2 bg-gray-100 dark:bg-dark-bg rounded-full overflow-hidden">
                          <div className="h-full bg-primary-green rounded-full" style={{ width: `${widthPct}%` }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Job Roles Headcount */}
            <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-dark-border pb-3">
                <div className="flex items-center gap-2">
                  <Briefcase className="w-5 h-5 text-banana-gold" />
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-charcoal-text dark:text-dark-text">
                      Job Roles &amp; Positions
                    </h2>
                    <p className="text-[11px] text-muted-text dark:text-dark-muted">
                      Active employees by current job classification • M: {employeeGenderStats.male} / F: {employeeGenderStats.female}
                    </p>
                  </div>
                </div>
                <Link href="/dashboard/hr/jobs" className="text-[11px] font-semibold text-leaf-green hover:underline">
                  Manage →
                </Link>
              </div>

              {jobStats.length === 0 ? (
                <div className="py-6 text-center text-xs text-muted-text">No active job roles found.</div>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {jobStats.map((j) => {
                    const widthPct = Math.max(4, Math.round((j.headcount / maxJobHead) * 100))
                    return (
                      <div key={j.jobcode} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-charcoal-text dark:text-dark-text">
                            <span className="font-mono font-bold text-primary-green dark:text-leaf-green mr-1.5">
                              {j.jobcode}
                            </span>
                            {j.jobdesc}
                          </span>
                          <span className="font-mono font-bold text-charcoal-text dark:text-dark-text">
                            {j.headcount}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-gray-100 dark:bg-dark-bg rounded-full overflow-hidden">
                          <div className="h-full bg-banana-gold rounded-full" style={{ width: `${widthPct}%` }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Recent / Current Employees Snapshot */}
          <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-dark-border pb-3">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-primary-green dark:text-leaf-green" />
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-charcoal-text dark:text-dark-text">
                    Employees Snapshot &amp; Current Assignments
                  </h2>
                  <p className="text-[11px] text-muted-text dark:text-dark-muted">
                    Most recently hired personnel with current role &amp; separation status
                  </p>
                </div>
              </div>
              <Link href="/dashboard/hr/employees" className="text-[11px] font-semibold text-leaf-green hover:underline">
                Full Roster →
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FAF7F0] dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border uppercase text-muted-text font-semibold">
                  <tr>
                    <th className="p-2.5">Emp No</th>
                    <th className="p-2.5">Employee Name</th>
                    <th className="p-2.5">Current Role</th>
                    <th className="p-2.5">Department</th>
                    <th className="p-2.5">Hire Date</th>
                    <th className="p-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                  {recentEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-4 text-center text-muted-text">
                        No employee records found.
                      </td>
                    </tr>
                  ) : (
                    recentEmployees.map((emp) => (
                      <tr key={emp.empno} className="hover:bg-gray-50/60 dark:hover:bg-dark-border/30">
                        <td className="p-2.5 font-mono font-bold text-primary-green dark:text-leaf-green">
                          {emp.empno}
                        </td>
                        <td className="p-2.5 font-semibold text-charcoal-text dark:text-dark-text">
                          {emp.name}
                        </td>
                        <td className="p-2.5">{emp.currentJob || 'Unassigned'}</td>
                        <td className="p-2.5">{emp.currentDept || 'Unassigned'}</td>
                        <td className="p-2.5 font-mono">{emp.hiredate}</td>
                        <td className="p-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              emp.sepdate ? 'badge-pending' : 'badge-active'
                            }`}
                          >
                            {emp.sepdate ? `Separated (${emp.sepdate})` : 'Active'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Restricted Notice for Users with Zero Operational Rights */}
      {!canViewCust && !canViewProd && !canViewHr && !canViewOrders && !canViewFinance && (
        <div className="p-8 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface shadow-card text-center space-y-2">
          <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-dark-bg text-muted-text flex items-center justify-center mx-auto">
            <TrendingUp className="w-5 h-5 text-gray-400" />
          </div>
          <h2 className="text-sm font-bold text-charcoal-text dark:text-dark-text">
            {accountStatus === 'pending'
              ? 'Operational Analytics Locked (Pending Approval)'
              : 'No Departmental Analytics Assigned'}
          </h2>
          <p className="text-xs text-muted-text dark:text-dark-muted max-w-md mx-auto">
            {accountStatus === 'pending'
              ? 'Your account is awaiting administrator approval. Once activated and assigned module rights, your departmental analytics will appear here.'
              : 'Your current account has no operational module rights granted yet. Contact an administrator to request access.'}
          </p>
        </div>
      )}
    </div>
  )
}
