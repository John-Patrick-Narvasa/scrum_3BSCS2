'use client'

import React, { useState, useMemo } from 'react'
import { runReportAction } from '@/lib/actions/reports.actions'
import { ReportType } from '@/lib/validations/reports.schema'
import LogoSeal from '@/components/LogoSeal'
import ReportVisualCharts from '@/components/ReportVisualCharts'
import { computeCareerPositionStatuses } from '@/lib/utils/job-history'
import {
  FileText,
  Printer,
  Filter,
  CheckCircle2,
  Lock,
  Package,
  Users,
  ShoppingCart,
  BarChart3,
} from 'lucide-react'

interface Props {
  employees: { empno: string; firstname: string | null; lastname: string | null }[]
  effectiveRole: string
  rights: string[]
  dateBounds?: { minDate: string; maxDate: string }
}

interface ReportMeta {
  id: ReportType
  department: 'Customer & Sales' | 'Product & Pricing' | 'Human Resources' | 'Executive & Financial'
  label: string
  desc: string
  requiredRights: string[]
  filterMode: 'DATE_TOPN' | 'EMP_NO' | 'NONE'
}

const REPORT_DEFINITIONS: ReportMeta[] = [
  {
    id: 'TOP_CUSTOMERS',
    department: 'Customer & Sales',
    label: '1. Top Customers by Revenue',
    desc: 'Aggregates total invoiced volume, payments received, and open receivables per customer.',
    requiredRights: ['REP_TOPCUST'],
    filterMode: 'DATE_TOPN',
  },
  {
    id: 'PRODUCT_MASTER',
    department: 'Product & Pricing',
    label: '2. Product Master Price List',
    desc: 'Catalog inventory with active unit prices as evaluated by the get_price_as_of function.',
    requiredRights: ['REP_PRODMASTER'],
    filterMode: 'NONE',
  },
  {
    id: 'TOP_PRODUCTS',
    department: 'Product & Pricing',
    label: '3. Top Selling Products (Qty & Revenue)',
    desc: 'Identifies highest-velocity products ranked by units sold and generated revenue.',
    requiredRights: ['REP_TOPPROD'],
    filterMode: 'DATE_TOPN',
  },
  {
    id: 'ACTIVE_EMPLOYEES',
    department: 'Human Resources',
    label: '4. Active Employees Roster',
    desc: 'Directory of currently employed staff (excluding separated employees).',
    requiredRights: ['REP_ACTEMP'],
    filterMode: 'NONE',
  },
  {
    id: 'ALL_EMPLOYEES',
    department: 'Human Resources',
    label: '5. Complete Employee Directory',
    desc: 'Complete workforce historical register including both active and separated personnel.',
    requiredRights: ['REP_ALLEMP'],
    filterMode: 'NONE',
  },
  {
    id: 'EMPLOYEE_JOB_HISTORY',
    department: 'Human Resources',
    label: '6. Employee Career & Compensation History',
    desc: 'Detailed chronological promotions, job titles, department transfers, and salary rates.',
    requiredRights: ['REP_JOBHIST', 'JHIST_VIEW'],
    filterMode: 'EMP_NO',
  },
  {
    id: 'TOP_SALES',
    department: 'Customer & Sales',
    label: '7. Top Sales Transactions',
    desc: 'Highest-value transaction headers with reconciled payments and remaining balances.',
    requiredRights: ['REP_TOPSALES'],
    filterMode: 'DATE_TOPN',
  },
]

export default function ReportsManager({ employees, effectiveRole, rights, dateBounds }: Props) {
  const isSystemAdmin = effectiveRole === 'admin' || effectiveRole === 'superadmin'

  const minDate = dateBounds?.minDate || '2024-01-01'
  const maxDate = dateBounds?.maxDate || new Date().toISOString().split('T')[0]

  // Determine user's primary department affinity for smart initial view
  const userPrimaryDept = useMemo(() => {
    if (rights.some((r) => r.startsWith('EMP_') || r.startsWith('DEPT_') || r.startsWith('JOB_') || r.startsWith('JHIST_'))) {
      return 'Human Resources'
    }
    if (rights.some((r) => r.startsWith('PROD_') || r.startsWith('PRICE_'))) {
      return 'Product & Pricing'
    }
    if (rights.some((r) => r.startsWith('CUST_') || r.startsWith('SALE_') || r.startsWith('PAY_'))) {
      return 'Customer & Sales'
    }
    return 'All'
  }, [rights])

  function hasAccess(reqRights: string[]) {
    if (isSystemAdmin) return true
    return reqRights.every((r) => rights.includes(r))
  }

  // Filter accessible reports
  const permittedReports = useMemo(() => {
    return REPORT_DEFINITIONS.filter((r) => hasAccess(r.requiredRights))
  }, [isSystemAdmin, rights])

  const availableDepartments = useMemo(() => {
    const depts = new Set(permittedReports.map((r) => r.department))
    return (['Customer & Sales', 'Product & Pricing', 'Human Resources'] as const).filter((d) =>
      depts.has(d)
    )
  }, [permittedReports])

  // Initial department view & selection
  const [deptFilter, setDeptFilter] = useState<string>(
    userPrimaryDept !== 'All' &&
      !isSystemAdmin &&
      permittedReports.some((r) => r.department === userPrimaryDept)
      ? userPrimaryDept
      : 'All'
  )

  const [selectedReport, setSelectedReport] = useState<ReportType>(() => {
    if (permittedReports.length > 0) {
      return permittedReports[0].id
    }
    return 'TOP_CUSTOMERS'
  })

  const [dateFrom, setDateFrom] = useState(minDate)
  const [dateTo, setDateTo] = useState(maxDate)
  const [topN, setTopN] = useState(10)
  const [empNo, setEmpNo] = useState(employees[0]?.empno ?? '')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showChartsInView, setShowChartsInView] = useState(true)
  const [includeChartsInPrint, setIncludeChartsInPrint] = useState(true)
  const [result, setResult] = useState<{
    type: ReportType
    title: string
    scopeLabel: string
    generatedAt: string
    data: any
  } | null>(null)

  const currentMeta =
    permittedReports.find((r) => r.id === selectedReport) ?? permittedReports[0] ?? null

  // Filtered definitions for current department tab (only permitted reports)
  const displayedReports = useMemo(() => {
    if (deptFilter === 'All') return permittedReports
    return permittedReports.filter((r) => r.department === deptFilter)
  }, [deptFilter, permittedReports])

  async function handleRunReport(e: React.FormEvent) {
    e.preventDefault()
    if (!currentMeta) return
    setLoading(true)
    setError(null)

    const effectiveDateFrom = dateFrom && dateFrom < minDate ? minDate : dateFrom
    const effectiveDateTo = dateTo && dateTo > maxDate ? maxDate : dateTo
    const executedMeta = currentMeta

    let scopeLabel = 'All Active Records'
    if (executedMeta.filterMode === 'DATE_TOPN') {
      scopeLabel = `Period: ${effectiveDateFrom || 'Start'} to ${effectiveDateTo || 'Today'} • Top ${topN}`
    } else if (executedMeta.filterMode === 'EMP_NO') {
      scopeLabel = `Employee: ${empNo}`
    }

    const res = await runReportAction({
      reportType: executedMeta.id,
      dateFrom: effectiveDateFrom,
      dateTo: effectiveDateTo,
      topN,
      empNo,
    })

    setLoading(false)
    if (res.success && res.reportType) {
      const resolvedMeta = REPORT_DEFINITIONS.find((r) => r.id === res.reportType) ?? executedMeta
      setResult({
        type: res.reportType,
        title: resolvedMeta.label,
        scopeLabel,
        generatedAt: new Date().toLocaleDateString(),
        data: res.data,
      })
    } else {
      setResult(null)
      setError(res.error || JSON.stringify(res.errors))
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 print:p-0 print:space-y-4">
      {/* Header Banner */}
      <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-lg p-5 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary-green dark:text-leaf-green" />
            <h1 className="text-xl sm:text-2xl font-bold text-charcoal-text dark:text-dark-text tracking-tight">
              Operational & Executive Reports
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted-text dark:text-dark-muted mt-1">
            Role: <span className="font-mono font-semibold text-primary-green dark:text-leaf-green">{effectiveRole}</span>{' '}
            • Report views tailored to your assigned department and granted permissions.
          </p>
        </div>

        {result && (
          <div className="flex flex-wrap items-center gap-3 self-start md:self-center">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-charcoal-text dark:text-dark-text cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showChartsInView}
                onChange={(e) => setShowChartsInView(e.target.checked)}
                className="rounded text-primary-green focus:ring-primary-green"
              />
              <BarChart3 className="w-3.5 h-3.5 text-primary-green dark:text-leaf-green" />
              <span>Show Visual Charts</span>
            </label>

            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-charcoal-text dark:text-dark-text cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeChartsInPrint}
                onChange={(e) => setIncludeChartsInPrint(e.target.checked)}
                className="rounded text-primary-green focus:ring-primary-green"
              />
              <span>Include Charts in Print</span>
            </label>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 bg-primary-green text-white text-xs font-semibold rounded-md hover:bg-primary-hover transition shadow-sm flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save as PDF</span>
            </button>
          </div>
        )}
      </div>

      {permittedReports.length === 0 ? (
        <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-lg p-8 text-center shadow-card print:hidden">
          <Lock className="w-8 h-8 text-muted-text dark:text-dark-muted mx-auto mb-2" />
          <h2 className="text-sm font-bold text-charcoal-text dark:text-dark-text">
            No Reports Assigned
          </h2>
          <p className="text-xs text-muted-text dark:text-dark-muted mt-1">
            You do not have report permissions assigned for any module. Contact an administrator to request access.
          </p>
        </div>
      ) : (
        <>
          {/* Department Tabs Bar */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-gray-200 dark:border-dark-border print:hidden">
            <button
              type="button"
              onClick={() => setDeptFilter('All')}
              className={`px-3 py-1.5 text-xs font-medium rounded-t-md transition ${
                deptFilter === 'All'
                  ? 'bg-primary-green text-white font-semibold'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-border'
              }`}
            >
              All Accessible Reports ({permittedReports.length})
            </button>

            {availableDepartments.includes('Customer & Sales') && (
              <button
                type="button"
                onClick={() => setDeptFilter('Customer & Sales')}
                className={`px-3 py-1.5 text-xs font-medium rounded-t-md transition flex items-center gap-1.5 ${
                  deptFilter === 'Customer & Sales'
                    ? 'bg-primary-green text-white font-semibold'
                    : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-border'
                }`}
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>Customer & Sales</span>
              </button>
            )}

            {availableDepartments.includes('Product & Pricing') && (
              <button
                type="button"
                onClick={() => setDeptFilter('Product & Pricing')}
                className={`px-3 py-1.5 text-xs font-medium rounded-t-md transition flex items-center gap-1.5 ${
                  deptFilter === 'Product & Pricing'
                    ? 'bg-primary-green text-white font-semibold'
                    : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-border'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                <span>Product & Pricing</span>
              </button>
            )}

            {availableDepartments.includes('Human Resources') && (
              <button
                type="button"
                onClick={() => setDeptFilter('Human Resources')}
                className={`px-3 py-1.5 text-xs font-medium rounded-t-md transition flex items-center gap-1.5 ${
                  deptFilter === 'Human Resources'
                    ? 'bg-primary-green text-white font-semibold'
                    : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-border'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Human Resources</span>
              </button>
            )}
          </div>

          {/* Report Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 print:hidden">
            {displayedReports.map((rep) => {
              const isSelected = currentMeta?.id === rep.id

              return (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => {
                    setSelectedReport(rep.id)
                    setError(null)
                  }}
                  className={`p-3.5 text-left border rounded-lg transition shadow-card flex flex-col justify-between ${
                    isSelected
                      ? 'border-primary-green ring-2 ring-primary-green/30 bg-emerald-50/50 dark:bg-emerald-950/20'
                      : 'bg-white dark:bg-dark-surface border-gray-200 dark:border-dark-border hover:bg-gray-50/70 dark:hover:bg-dark-border/40'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-text dark:text-dark-muted">
                        {rep.department}
                      </span>
                      <span
                        className="text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1 badge-active"
                      >
                        <CheckCircle2 className="w-3 h-3 text-leaf-green" /> Available
                      </span>
                    </div>
                    <div className="text-xs font-bold text-charcoal-text dark:text-dark-text leading-snug">
                      {rep.label}
                    </div>
                    <p className="text-[11px] text-muted-text dark:text-dark-muted mt-1 line-clamp-2">
                      {rep.desc}
                    </p>
                  </div>

                  <div className="mt-3 pt-2 border-t border-gray-100 dark:border-dark-border flex items-center justify-between text-[10px] font-mono text-gray-500 dark:text-dark-muted">
                    <span>Rights: {rep.requiredRights.join(', ')}</span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Parameter Filter Bar */}
          {currentMeta && (
          <form
            onSubmit={handleRunReport}
            className="p-4 border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card flex flex-wrap items-end gap-3 print:hidden"
          >
        <div className="flex-1 min-w-[240px]">
          <div className="text-xs font-bold text-primary-green dark:text-leaf-green mb-1 flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5" />
            <span>Active Report: {currentMeta.label}</span>
          </div>
          <p className="text-[11px] text-muted-text dark:text-dark-muted">{currentMeta.desc}</p>
        </div>

        {currentMeta.filterMode === 'DATE_TOPN' && (
          <>
            <div>
              <div className="flex items-center justify-between mb-1 gap-2">
                <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                  From Date
                </label>
                <span className="text-[10px] text-muted-text font-mono">Min: {minDate}</span>
              </div>
              <input
                type="date"
                min={minDate}
                max={dateTo || maxDate}
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1 gap-2">
                <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                  To Date
                </label>
                <span className="text-[10px] text-muted-text font-mono">Max: {maxDate}</span>
              </div>
              <input
                type="date"
                min={dateFrom || minDate}
                max={maxDate}
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-300 mb-1">
                Top N
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={topN}
                onChange={(e) => setTopN(Number(e.target.value))}
                className="p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs w-20 bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
                required
              />
            </div>
            <div className="flex items-center gap-1.5 self-end pb-0.5">
              <button
                type="button"
                onClick={() => {
                  setDateFrom(minDate)
                  setDateTo(maxDate)
                }}
                className="px-2.5 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 border border-leaf-green/40 text-primary-green dark:text-leaf-green hover:bg-emerald-100 rounded text-[11px] font-semibold transition"
                title={`Reset to recorded transaction range (${minDate} to ${maxDate})`}
              >
                Full Scope
              </button>
            </div>
          </>
        )}

        {currentMeta.filterMode === 'EMP_NO' && (
          <div className="min-w-[240px]">
            <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-300 mb-1">
              Select Employee
            </label>
            <select
              value={empNo}
              onChange={(e) => setEmpNo(e.target.value)}
              className="w-full p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
              required
            >
              <option value="">Select Employee...</option>
              {employees.map((emp) => (
                <option key={emp.empno} value={emp.empno}>
                  {emp.empno} — {emp.lastname}, {emp.firstname}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 ml-auto">
          <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-charcoal-text dark:text-dark-text cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showChartsInView}
              onChange={(e) => setShowChartsInView(e.target.checked)}
              className="rounded text-primary-green focus:ring-primary-green"
            />
            <span>Show Visual Charts</span>
          </label>
          <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-charcoal-text dark:text-dark-text cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeChartsInPrint}
              onChange={(e) => setIncludeChartsInPrint(e.target.checked)}
              className="rounded text-primary-green focus:ring-primary-green"
            />
            <span>Print Charts</span>
          </label>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2 bg-primary-green text-white text-xs font-semibold rounded-md hover:bg-primary-hover disabled:opacity-50 transition shadow-sm"
          >
            {loading ? 'Running Query...' : 'Generate Report'}
          </button>
        </div>
      </form>
      )}
      </>
      )}

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg border border-maroon/40 bg-red-50 dark:bg-red-950/30 text-maroon dark:text-red-300 text-xs flex items-center gap-2 print:hidden"
        >
          <Lock className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Report Output Renderer & Printable Document */}
      {result && (
        <div className="border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card overflow-hidden print:overflow-visible print:border-0 print:shadow-none">
          {/* Printable Official Header with Organization Logo Seal */}
          <div className="p-4 sm:p-5 bg-[#FAF7F0] dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <LogoSeal size="md" />
              <div>
                <div className="text-[11px] uppercase font-bold tracking-wider text-primary-green dark:text-leaf-green">
                  Hope, Inc. / BAI Archives — Official Operational Report
                </div>
                <h2 className="text-base sm:text-lg font-bold text-charcoal-text dark:text-dark-text mt-0.5">
                  {result.title}
                </h2>
                <div className="text-[11px] text-muted-text dark:text-dark-muted font-mono">
                  {result.scopeLabel}
                </div>
              </div>
            </div>
            <div className="text-right text-[11px] font-mono text-muted-text dark:text-dark-muted shrink-0">
              <div>Generated: {result.generatedAt}</div>
              <div>Role: {effectiveRole.toUpperCase()}</div>
            </div>
          </div>

          {/* Optional Visual Aids / Charts & Graphs */}
          {(showChartsInView || includeChartsInPrint) && (
            <ReportVisualCharts
              reportType={result.type}
              data={result.data}
              className={`${showChartsInView ? 'block' : 'hidden'} ${
                includeChartsInPrint ? 'print:block' : 'print:hidden'
              }`}
            />
          )}

          <div className="overflow-x-auto print:overflow-visible">
            {result.type === 'TOP_CUSTOMERS' && (
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border uppercase text-muted-text font-semibold">
                  <tr>
                    <th className="p-3">Rank</th>
                    <th className="p-3">Cust No</th>
                    <th className="p-3">Customer Name</th>
                    <th className="p-3">Terms</th>
                    <th className="p-3 text-right">Orders</th>
                    <th className="p-3 text-right">Sales Volume</th>
                    <th className="p-3 text-right">Paid Amount</th>
                    <th className="p-3 text-right">Open Receivables</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                  {result.data.map((row: any, idx: number) => (
                    <tr key={row.custno} className="hover:bg-gray-50 dark:hover:bg-dark-border/40">
                      <td className="p-3 font-mono font-bold text-primary-green">#{idx + 1}</td>
                      <td className="p-3 font-mono font-semibold">{row.custno}</td>
                      <td className="p-3 font-medium text-charcoal-text dark:text-dark-text">
                        {row.custname}
                      </td>
                      <td className="p-3 font-mono">{row.payterms}</td>
                      <td className="p-3 text-right font-mono">{row.orderCount}</td>
                      <td className="p-3 text-right font-mono font-bold text-primary-green dark:text-leaf-green">
                        ₱{row.totalSalesVolume.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="p-3 text-right font-mono text-emerald-700 dark:text-emerald-400">
                        ₱{row.totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="p-3 text-right font-mono font-semibold text-amber-700 dark:text-amber-400">
                        ₱{row.openBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                  {result.data.length === 0 && (
                    <tr>
                      <td colSpan={8} className="p-6 text-center text-muted-text">
                        No transactions recorded for the specified criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}

            {result.type === 'PRODUCT_MASTER' && (
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border uppercase text-muted-text font-semibold">
                  <tr>
                    <th className="p-3">Product Code</th>
                    <th className="p-3">Description</th>
                    <th className="p-3">Unit</th>
                    <th className="p-3 text-right">Active Unit Price</th>
                    <th className="p-3">Effective Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                  {result.data.map((row: any) => (
                    <tr key={row.prodcode} className="hover:bg-gray-50 dark:hover:bg-dark-border/40">
                      <td className="p-3 font-mono font-bold text-primary-green dark:text-leaf-green">
                        {row.prodcode}
                      </td>
                      <td className="p-3 font-medium text-charcoal-text dark:text-dark-text">
                        {row.description}
                      </td>
                      <td className="p-3 font-mono">{row.unit}</td>
                      <td className="p-3 text-right font-mono font-bold text-primary-green dark:text-leaf-green">
                        {row.currentPrice !== null
                          ? `₱${row.currentPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                          : 'No active rate'}
                      </td>
                      <td className="p-3 font-mono text-muted-text">{row.effectiveDate || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {result.type === 'TOP_PRODUCTS' && (
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border uppercase text-muted-text font-semibold">
                  <tr>
                    <th className="p-3">Rank</th>
                    <th className="p-3">Product Code</th>
                    <th className="p-3">Description</th>
                    <th className="p-3">Unit</th>
                    <th className="p-3 text-right">Units Sold</th>
                    <th className="p-3 text-right">Lines</th>
                    <th className="p-3 text-right">Total Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                  {result.data.map((row: any, idx: number) => (
                    <tr key={row.prodcode} className="hover:bg-gray-50 dark:hover:bg-dark-border/40">
                      <td className="p-3 font-mono font-bold text-primary-green">#{idx + 1}</td>
                      <td className="p-3 font-mono font-semibold">{row.prodcode}</td>
                      <td className="p-3 font-medium text-charcoal-text dark:text-dark-text">
                        {row.description}
                      </td>
                      <td className="p-3 font-mono">{row.unit}</td>
                      <td className="p-3 text-right font-mono font-semibold">{row.totalQuantity}</td>
                      <td className="p-3 text-right font-mono">{row.transactionCount}</td>
                      <td className="p-3 text-right font-mono font-bold text-primary-green dark:text-leaf-green">
                        ₱{row.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {(result.type === 'ACTIVE_EMPLOYEES' || result.type === 'ALL_EMPLOYEES') && (
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border uppercase text-muted-text font-semibold">
                  <tr>
                    <th className="p-3">Emp No</th>
                    <th className="p-3">Full Name</th>
                    <th className="p-3">Gender</th>
                    <th className="p-3">Hire Date</th>
                    <th className="p-3">Separation Date</th>
                    {result.type === 'ALL_EMPLOYEES' && <th className="p-3">Status</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                  {result.data.map((emp: any) => (
                    <tr key={emp.empno} className="hover:bg-gray-50 dark:hover:bg-dark-border/40">
                      <td className="p-3 font-mono font-bold text-primary-green">{emp.empno}</td>
                      <td className="p-3 font-semibold text-charcoal-text dark:text-dark-text">
                        {emp.lastname}, {emp.firstname}
                      </td>
                      <td className="p-3">{emp.gender}</td>
                      <td className="p-3 font-mono">{emp.hiredate}</td>
                      <td className="p-3 font-mono text-muted-text">{emp.sepdate || '—'}</td>
                      {result.type === 'ALL_EMPLOYEES' && (
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              emp.sepdate ? 'badge-pending' : 'badge-active'
                            }`}
                          >
                            {emp.employmentStatus}
                          </span>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {result.type === 'EMPLOYEE_JOB_HISTORY' && (
              <div className="p-4 space-y-4">
                <div className="p-3.5 bg-emerald-50/50 dark:bg-emerald-950/20 border border-leaf-green/30 rounded-lg text-xs flex flex-wrap gap-6">
                  <div>
                    <span className="text-muted-text">Employee:</span>{' '}
                    <strong className="font-mono text-primary-green dark:text-leaf-green">
                      {result.data.employee.empno} — {result.data.employee.lastname},{' '}
                      {result.data.employee.firstname}
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted-text">Birth Date:</span>{' '}
                    <strong className="font-mono">{result.data.employee.birthdate}</strong>
                  </div>
                  <div>
                    <span className="text-muted-text">Hire Date:</span>{' '}
                    <strong className="font-mono">{result.data.employee.hiredate}</strong>
                  </div>
                  <div>
                    <span className="text-muted-text">Status:</span>{' '}
                    <strong className="font-mono">
                      {result.data.employee.sepdate ? `Separated on ${result.data.employee.sepdate}` : 'Active'}
                    </strong>
                  </div>
                </div>

                <table className="w-full text-xs text-left border border-gray-200 dark:border-dark-border rounded">
                  <thead className="bg-gray-50 dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border uppercase text-muted-text font-semibold">
                    <tr>
                      <th className="p-3">Effective Date</th>
                      <th className="p-3">Role Status</th>
                      <th className="p-3">Job Title</th>
                      <th className="p-3">Department</th>
                      <th className="p-3 text-right">Compensation Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                    {(() => {
                      const statusMap = computeCareerPositionStatuses(
                        result.data.history.map((h: any) => ({
                          empno: h.empno,
                          effdate: h.effdate,
                          jobcode: h.jobcode,
                          sepdate: result.data.employee?.sepdate ?? null,
                        }))
                      )
                      return result.data.history.map((h: any) => {
                        const posStatus =
                          statusMap.get(`${h.empno}|${h.jobcode}|${h.effdate}`) ?? 'past'
                        return (
                          <tr key={`${h.empno}-${h.jobcode}-${h.effdate}`}>
                            <td className="p-3 font-mono">{h.effdate}</td>
                            <td className="p-3 whitespace-nowrap">
                              {posStatus === 'current' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold badge-active">
                                  ★ Current
                                </span>
                              )}
                              {posStatus === 'latest_separated' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold badge-pending">
                                  Latest (Separated)
                                </span>
                              )}
                              {posStatus === 'scheduled' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                  Scheduled
                                </span>
                              )}
                              {posStatus === 'past' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 text-muted-text">
                                  Past
                                </span>
                              )}
                            </td>
                            <td className="p-3 font-medium">
                              <span className="font-mono text-primary-green font-semibold">{h.jobcode}</span> — {h.jobdesc}
                            </td>
                            <td className="p-3">
                              <span className="font-mono text-muted-text">{h.deptcode}</span> — {h.deptname}
                            </td>
                            <td className="p-3 text-right font-mono font-bold text-primary-green dark:text-leaf-green">
                              ₱{h.salary.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </td>
                          </tr>
                        )
                      })
                    })()}
                    {result.data.history.length === 0 && (
                      <tr>
                        <td colSpan={5} className="p-4 text-center text-muted-text">
                          No job history records recorded.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {result.type === 'TOP_SALES' && (
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border uppercase text-muted-text font-semibold">
                  <tr>
                    <th className="p-3">Rank</th>
                    <th className="p-3">Trans No</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Salesperson</th>
                    <th className="p-3 text-right">Sale Total</th>
                    <th className="p-3 text-right">Balance Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                  {result.data.map((row: any, idx: number) => (
                    <tr key={row.transno} className="hover:bg-gray-50 dark:hover:bg-dark-border/40">
                      <td className="p-3 font-mono font-bold text-primary-green">#{idx + 1}</td>
                      <td className="p-3 font-mono font-semibold">{row.transno}</td>
                      <td className="p-3 font-mono">{row.salesdate}</td>
                      <td className="p-3 font-medium">
                        {row.custno} — {row.custname}
                      </td>
                      <td className="p-3">{row.salesperson}</td>
                      <td className="p-3 text-right font-mono font-bold text-primary-green dark:text-leaf-green">
                        ₱{row.saleTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="p-3 text-right font-mono font-semibold text-amber-700 dark:text-amber-400">
                        ₱{row.openBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
