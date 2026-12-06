'use client'

import React from 'react'
import { ReportType } from '@/lib/validations/reports.schema'

interface Props {
  reportType: ReportType
  data: any
  className?: string
}

const CHART_COLORS = ['#1F5B34', '#3F7D4E', '#E8B923', '#7A2131', '#2563EB', '#0D9488', '#D97706']

function DonutChart({
  title,
  segments,
}: {
  title: string
  segments: { label: string; value: number; color: string }[]
}) {
  const total = segments.reduce((acc, s) => acc + s.value, 0)
  if (total <= 0) return null

  const size = 140
  const cx = size / 2
  const cy = size / 2
  const radius = 48
  const circumference = 2 * Math.PI * radius
  let cumulative = 0

  return (
    <div className="p-4 border border-gray-200 dark:border-dark-border rounded-lg bg-[#FAF7F0]/60 dark:bg-dark-bg/60 space-y-3 break-inside-avoid">
      <div className="text-xs font-bold uppercase tracking-wider text-primary-green dark:text-leaf-green">
        {title}
      </div>
      <div className="flex flex-col sm:flex-row items-center gap-4">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
          <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#E5E7EB" strokeWidth="18" />
          {segments.map((seg, i) => {
            const pct = seg.value / total
            const dash = pct * circumference
            const offset = -cumulative * circumference
            cumulative += pct
            return (
              <circle
                key={seg.label + i}
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="18"
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
                transform={`rotate(-90 ${cx} ${cy})`}
              />
            )
          })}
          <text
            x={cx}
            y={cy - 2}
            textAnchor="middle"
            className="text-base font-extrabold fill-charcoal-text dark:fill-white"
          >
            {total}
          </text>
          <text
            x={cx}
            y={cy + 12}
            textAnchor="middle"
            className="text-[9px] font-semibold uppercase fill-gray-500"
          >
            Total
          </text>
        </svg>

        <div className="flex-1 space-y-1.5 w-full">
          {segments.map((seg) => {
            const pct = Math.round((seg.value / total) * 1000) / 10
            return (
              <div key={seg.label} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="font-medium text-charcoal-text dark:text-dark-text">
                    {seg.label}
                  </span>
                </div>
                <span className="font-mono font-semibold text-muted-text dark:text-dark-muted">
                  {seg.value} ({pct}%)
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function HorizontalBarChart({
  title,
  items,
  formatValue,
  secondaryLabel,
}: {
  title: string
  items: { label: string; value: number; secondary?: number }[]
  formatValue: (v: number) => string
  secondaryLabel?: string
}) {
  if (items.length === 0) return null
  const maxVal = Math.max(...items.map((i) => i.value), 1)

  return (
    <div className="p-4 border border-gray-200 dark:border-dark-border rounded-lg bg-[#FAF7F0]/60 dark:bg-dark-bg/60 space-y-3 break-inside-avoid">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-primary-green dark:text-leaf-green">
          {title}
        </span>
        {secondaryLabel && (
          <div className="flex items-center gap-3 text-[10px] text-muted-text">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-primary-green inline-block" /> Primary
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-banana-gold inline-block" /> {secondaryLabel}
            </span>
          </div>
        )}
      </div>

      <div className="space-y-2">
        {items.slice(0, 10).map((item, idx) => {
          const widthPct = Math.max(2, Math.round((item.value / maxVal) * 100))
          const secPct =
            item.secondary !== undefined
              ? Math.max(0, Math.min(100, Math.round((item.secondary / maxVal) * 100)))
              : null

          return (
            <div key={item.label + idx} className="space-y-1 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-charcoal-text dark:text-dark-text truncate">
                  {item.label}
                </span>
                <span className="font-mono font-bold text-primary-green dark:text-leaf-green shrink-0">
                  {formatValue(item.value)}
                </span>
              </div>
              <div className="w-full h-2.5 bg-gray-200 dark:bg-dark-border rounded-full overflow-hidden relative">
                <div
                  className="h-full bg-primary-green rounded-full"
                  style={{ width: `${widthPct}%` }}
                />
                {secPct !== null && secPct > 0 && (
                  <div
                    className="h-1 bg-banana-gold rounded-full absolute bottom-0 left-0"
                    style={{ width: `${secPct}%` }}
                  />
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function ReportVisualCharts({ reportType, data, className = '' }: Props) {
  if (!data) return null

  if (reportType === 'TOP_CUSTOMERS' && Array.isArray(data) && data.length > 0) {
    const totalSales = data.reduce((a, r) => a + Number(r.totalSalesVolume || 0), 0)
    const totalPaid = data.reduce((a, r) => a + Number(r.totalPaid || 0), 0)
    const totalOpen = data.reduce((a, r) => a + Number(r.openBalance || 0), 0)

    return (
      <div className={`p-4 border-b border-gray-200 dark:border-dark-border space-y-4 ${className}`}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-leaf-green/30">
            <span className="text-[10px] font-bold uppercase text-muted-text block">Combined Sales Volume</span>
            <span className="text-base font-extrabold font-mono text-primary-green dark:text-leaf-green">
              ₱{totalSales.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-emerald-50/40 dark:bg-emerald-950/10 border border-gray-200 dark:border-dark-border">
            <span className="text-[10px] font-bold uppercase text-muted-text block">Payments Collected</span>
            <span className="text-base font-extrabold font-mono text-leaf-green">
              ₱{totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
            <span className="text-[10px] font-bold uppercase text-muted-text block">Open Receivables</span>
            <span className="text-base font-extrabold font-mono text-amber-700 dark:text-amber-400">
              ₱{totalOpen.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        <HorizontalBarChart
          title="Top Customers — Revenue vs Paid Collections"
          secondaryLabel="Paid Amount"
          items={data.map((r: any) => ({
            label: `${r.custno} — ${r.custname}`,
            value: Number(r.totalSalesVolume || 0),
            secondary: Number(r.totalPaid || 0),
          }))}
          formatValue={(v) => `₱${v.toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
        />
      </div>
    )
  }

  if (reportType === 'PRODUCT_MASTER' && Array.isArray(data) && data.length > 0) {
    const unitCounts = new Map<string, number>()
    for (const r of data) {
      const u = String(r.unit || 'N/A').toUpperCase()
      unitCounts.set(u, (unitCounts.get(u) ?? 0) + 1)
    }
    const unitSegments = Array.from(unitCounts.entries()).map(([label, value], idx) => ({
      label,
      value,
      color: CHART_COLORS[idx % CHART_COLORS.length],
    }))

    const pricedTop = [...data]
      .filter((r) => r.currentPrice !== null)
      .sort((a, b) => Number(b.currentPrice) - Number(a.currentPrice))
      .slice(0, 8)

    return (
      <div className={`p-4 border-b border-gray-200 dark:border-dark-border grid grid-cols-1 md:grid-cols-2 gap-4 ${className}`}>
        <DonutChart title="Catalog Distribution by Unit" segments={unitSegments} />
        <HorizontalBarChart
          title="Highest Active Unit Prices"
          items={pricedTop.map((r: any) => ({
            label: `${r.prodcode} — ${r.description}`,
            value: Number(r.currentPrice || 0),
          }))}
          formatValue={(v) => `₱${v.toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
        />
      </div>
    )
  }

  if (reportType === 'TOP_PRODUCTS' && Array.isArray(data) && data.length > 0) {
    return (
      <div className={`p-4 border-b border-gray-200 dark:border-dark-border grid grid-cols-1 md:grid-cols-2 gap-4 ${className}`}>
        <HorizontalBarChart
          title="Top Products by Revenue"
          items={data.map((r: any) => ({
            label: `${r.prodcode} — ${r.description}`,
            value: Number(r.totalRevenue || 0),
          }))}
          formatValue={(v) => `₱${v.toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
        />
        <HorizontalBarChart
          title="Top Products by Units Sold"
          items={data.map((r: any) => ({
            label: `${r.prodcode} — ${r.description}`,
            value: Number(r.totalQuantity || 0),
          }))}
          formatValue={(v) => `${v.toLocaleString()} units`}
        />
      </div>
    )
  }

  if ((reportType === 'ACTIVE_EMPLOYEES' || reportType === 'ALL_EMPLOYEES') && Array.isArray(data) && data.length > 0) {
    const maleCount = data.filter((e: any) => e.gender === 'M').length
    const femaleCount = data.filter((e: any) => e.gender === 'F').length
    const activeCount = data.filter((e: any) => !e.sepdate).length
    const sepCount = data.filter((e: any) => Boolean(e.sepdate)).length

    const yearMap = new Map<string, number>()
    for (const e of data) {
      const y = e.hiredate ? String(e.hiredate).slice(0, 4) : 'Unknown'
      yearMap.set(y, (yearMap.get(y) ?? 0) + 1)
    }
    const cohortItems = Array.from(yearMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([label, value]) => ({ label: `Hired ${label}`, value }))

    return (
      <div className={`p-4 border-b border-gray-200 dark:border-dark-border grid grid-cols-1 md:grid-cols-2 gap-4 ${className}`}>
        {reportType === 'ALL_EMPLOYEES' ? (
          <DonutChart
            title="Employment Status Distribution"
            segments={[
              { label: 'Currently Employed', value: activeCount, color: '#1F5B34' },
              { label: 'Separated', value: sepCount, color: '#E8B923' },
            ]}
          />
        ) : (
          <DonutChart
            title="Active Workforce Gender Breakdown"
            segments={[
              { label: 'Male (M)', value: maleCount, color: '#1F5B34' },
              { label: 'Female (F)', value: femaleCount, color: '#3F7D4E' },
            ]}
          />
        )}
        <HorizontalBarChart
          title="Hiring Cohort Distribution"
          items={cohortItems}
          formatValue={(v) => `${v} staff`}
        />
      </div>
    )
  }

  if (reportType === 'EMPLOYEE_JOB_HISTORY' && data?.history && Array.isArray(data.history) && data.history.length > 0) {
    const chrono = [...data.history].sort((a: any, b: any) =>
      String(a.effdate).localeCompare(String(b.effdate))
    )
    const maxSalary = Math.max(...chrono.map((h: any) => Number(h.salary || 0)), 1000)
    const w = 620
    const h = 160
    const padX = 55
    const padY = 24
    const gw = w - padX * 2
    const gh = h - padY * 2

    const pts = chrono.map((item: any, idx: number) => {
      const x = chrono.length > 1 ? padX + (idx / (chrono.length - 1)) * gw : w / 2
      const y = h - padY - (Number(item.salary || 0) / maxSalary) * gh
      return { x, y, item }
    })

    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')

    return (
      <div className={`p-4 border-b border-gray-200 dark:border-dark-border ${className}`}>
        <div className="p-4 border border-gray-200 dark:border-dark-border rounded-lg bg-[#FAF7F0]/60 dark:bg-dark-bg/60 space-y-2 break-inside-avoid">
          <div className="text-xs font-bold uppercase tracking-wider text-primary-green dark:text-leaf-green">
            Compensation Progression Trajectory
          </div>
          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-40">
            {[0, 0.5, 1].map((ratio) => {
              const y = h - padY - ratio * gh
              return (
                <g key={ratio}>
                  <line x1={padX} y1={y} x2={w - padX} y2={y} stroke="#CBD5E1" strokeDasharray="3 3" />
                  <text x={padX - 6} y={y + 3} textAnchor="end" className="text-[9px] fill-gray-500 font-mono">
                    ₱{Math.round(ratio * maxSalary).toLocaleString()}
                  </text>
                </g>
              )
            })}
            {linePath && (
              <path d={linePath} fill="none" stroke="#1F5B34" strokeWidth="2.5" strokeLinecap="round" />
            )}
            {pts.map((pt, i) => (
              <g key={i}>
                <circle cx={pt.x} cy={pt.y} r="4.5" fill="#E8B923" stroke="#1F5B34" strokeWidth="2" />
                <text x={pt.x} y={h - 6} textAnchor="middle" className="text-[9px] fill-gray-600 font-mono">
                  {pt.item.effdate}
                </text>
              </g>
            ))}
          </svg>
        </div>
      </div>
    )
  }

  if (reportType === 'TOP_SALES' && Array.isArray(data) && data.length > 0) {
    return (
      <div className={`p-4 border-b border-gray-200 dark:border-dark-border ${className}`}>
        <HorizontalBarChart
          title="Top Sales Transactions — Total vs Settled Amount"
          secondaryLabel="Paid Amount"
          items={data.map((r: any) => ({
            label: `${r.transno} (${r.salesdate}) — ${r.custname}`,
            value: Number(r.saleTotal || 0),
            secondary: Number(r.paidTotal || 0),
          }))}
          formatValue={(v) => `₱${v.toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
        />
      </div>
    )
  }

  return null
}
