'use client'

import React, { useState, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  recordPaymentAction,
  updatePaymentAction,
  deletePaymentAction,
  restorePaymentAction,
} from '@/lib/actions/payment.actions'
import { PayMode } from '@/lib/validations/payment.schema'
import {
  CreditCard,
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  Check,
  X,
  CheckCircle2,
  AlertCircle,
  Search,
  Filter,
  DollarSign,
  Receipt,
  User,
  Calendar,
} from 'lucide-react'
import { SortChevron } from '@/components/SortChevron'

interface SaleBalanceRow {
  transno: string
  salesdate: string
  custno: string
  custname?: string | null
  total_amount: number
  paid_amount: number
  open_balance: number
}

interface CustomerBalanceRow {
  custno: string
  custname: string
  total_sales: number
  total_paid: number
  total_balance: number
}

interface Props {
  initialPayments: any[]
  total: number
  saleBalances: SaleBalanceRow[]
  customerBalances: CustomerBalanceRow[]
  role: string
  rights: string[]
  initialFilters: {
    transNo: string
    custNo: string
    dateFrom: string
    dateTo: string
    status: 'Active' | 'Inactive' | 'All'
  }
}

type SortField = 'orno' | 'transno' | 'custname' | 'paydate' | 'amount' | 'status' | 'stamp'

export default function PaymentManager({
  initialPayments,
  total,
  saleBalances,
  customerBalances,
  role,
  rights,
  initialFilters,
}: Props) {
  const router = useRouter()
  const isAdmin = role === 'admin' || role === 'superadmin'
  const canSeeStamp = isAdmin
  const canAdd = isAdmin || rights.includes('PAY_ADD')
  const canEdit = isAdmin || rights.includes('PAY_EDIT')
  const canDel = isAdmin || rights.includes('PAY_DEL')

  const openSales = saleBalances.filter((s) => Number(s.open_balance ?? 0) > 0)

  const [payments, setPayments] = useState(initialPayments)
  useEffect(() => {
    setPayments(initialPayments)
  }, [initialPayments])

  const [filters, setFilters] = useState(initialFilters)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // Sorting state
  const [sortField, setSortField] = useState<SortField>('paydate')
  const [sortAsc, setSortAsc] = useState<boolean>(false)

  // Record Payment Modal State
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalFeedback, setModalFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [newPay, setNewPay] = useState({
    transNo: openSales[0]?.transno ?? saleBalances[0]?.transno ?? '',
    payDate: new Date().toISOString().split('T')[0],
    amount: '',
    payMode: 'CASH' as PayMode,
    chkNo: '',
  })

  // In-table row editing state
  const [editingOrNo, setEditingOrNo] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({
    payDate: '',
    amount: '',
    payMode: 'CASH' as PayMode,
    chkNo: '',
  })

  const selectedSaleInfo = saleBalances.find((s) => s.transno === newPay.transNo)

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortAsc(!sortAsc)
    } else {
      setSortField(field)
      setSortAsc(true)
    }
  }

  const sortedPayments = useMemo(() => {
    return [...payments].sort((a, b) => {
      let valA: any = ''
      let valB: any = ''

      switch (sortField) {
        case 'orno':
          valA = a.orno || ''
          valB = b.orno || ''
          break
        case 'transno':
          valA = a.transno || ''
          valB = b.transno || ''
          break
        case 'custname':
          valA = (a.sales?.customer?.custname || a.sales?.custno || '').toLowerCase()
          valB = (b.sales?.customer?.custname || b.sales?.custno || '').toLowerCase()
          break
        case 'paydate':
          valA = new Date(a.paydate || 0).getTime()
          valB = new Date(b.paydate || 0).getTime()
          break
        case 'stamp':
          valA = (a.stamp || '').toLowerCase()
          valB = (b.stamp || '').toLowerCase()
          break
        case 'amount':
          valA = Number(a.amount || 0)
          valB = Number(b.amount || 0)
          break
        case 'status':
          valA = a.is_deleted ? 1 : 0
          valB = b.is_deleted ? 1 : 0
          break
        default:
          return 0
      }

      if (valA < valB) return sortAsc ? -1 : 1
      if (valA > valB) return sortAsc ? 1 : -1
      return 0
    })
  }, [payments, sortField, sortAsc])

  function handleFilter(e: React.FormEvent) {
    e.preventDefault()
    const params = new URLSearchParams()
    if (filters.transNo) params.set('transNo', filters.transNo)
    if (filters.custNo) params.set('custNo', filters.custNo)
    if (filters.dateFrom) params.set('dateFrom', filters.dateFrom)
    if (filters.dateTo) params.set('dateTo', filters.dateTo)
    if (filters.status) params.set('status', filters.status)
    router.push(`/dashboard/sales/payments?${params.toString()}`)
  }

  function handleOpenModal() {
    setModalFeedback(null)
    setNewPay({
      transNo: openSales[0]?.transno ?? saleBalances[0]?.transno ?? '',
      payDate: new Date().toISOString().split('T')[0],
      amount: '',
      payMode: 'CASH' as PayMode,
      chkNo: '',
    })
    setIsModalOpen(true)
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault()
    setModalFeedback(null)
    setIsSubmitting(true)

    try {
      const res = await recordPaymentAction({
        transNo: newPay.transNo,
        payDate: newPay.payDate,
        amount: Number(newPay.amount),
        payMode: newPay.payMode,
      })

      if (res.success) {
        setFeedback({ type: 'ok', text: res.message || 'Payment receipt posted successfully.' })
        setIsModalOpen(false)
        setNewPay({ ...newPay, amount: '', chkNo: '' })
        router.refresh()
      } else {
        setModalFeedback({
          type: 'err',
          text: res.error || (res.errors ? JSON.stringify(res.errors) : 'Failed to record payment.'),
        })
      }
    } catch (err: any) {
      setModalFeedback({ type: 'err', text: err.message || 'An unexpected error occurred.' })
    } finally {
      setIsSubmitting(false)
    }
  }

  function startEdit(p: any) {
    setEditingOrNo(p.orno)
    setEditForm({
      payDate: p.paydate ?? '',
      amount: String(p.amount ?? ''),
      payMode: (p.paymode as PayMode) || 'CASH',
      chkNo: p.chkno ?? '',
    })
  }

  async function handleUpdate(orNo: string) {
    setFeedback(null)
    const res = await updatePaymentAction({
      orNo,
      payDate: editForm.payDate,
      amount: Number(editForm.amount),
    })
    if (res.success) {
      setFeedback({ type: 'ok', text: res.message! })
      setEditingOrNo(null)
      router.refresh()
    } else {
      setFeedback({ type: 'err', text: res.error || JSON.stringify(res.errors) })
    }
  }

  async function handleDelete(orNo: string) {
    setFeedback(null)
    const res = await deletePaymentAction({ orNo })
    setFeedback(res.success ? { type: 'ok', text: res.message! } : { type: 'err', text: res.error! })
    if (res.success) router.refresh()
  }

  async function handleRestore(orNo: string) {
    setFeedback(null)
    const res = await restorePaymentAction({ orNo })
    setFeedback(res.success ? { type: 'ok', text: res.message! } : { type: 'err', text: res.error! })
    if (res.success) {
      setPayments((prev) =>
        filters.status === 'Inactive'
          ? prev.filter((p) => p.orno !== orNo)
          : prev.map((p) => (p.orno === orNo ? { ...p, is_deleted: false } : p))
      )
      router.refresh()
    }
  }

  const renderSortHeader = (label: string, field: SortField) => {
    const isCurrent = sortField === field
    return (
      <button
        type="button"
        onClick={() => handleSort(field)}
        className="inline-flex items-center gap-1.5 uppercase font-semibold hover:text-primary-green dark:hover:text-leaf-green transition group"
      >
        <span>{label}</span>
        <SortChevron active={isCurrent} ascending={sortAsc} />
      </button>
    )
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-lg p-5 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-primary-green dark:text-leaf-green" />
            <h1 className="text-xl sm:text-2xl font-bold text-charcoal-text dark:text-dark-text tracking-tight">
              Sales — Receipts & Payments
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted-text dark:text-dark-muted mt-1 max-w-3xl">
            Record official receipts (OR), manage invoice settlements, track customer receivables, and balance accounts.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs px-2.5 py-1 rounded-full font-mono font-semibold bg-emerald-100 text-primary-green dark:bg-emerald-950/40 dark:text-leaf-green border border-leaf-green/30">
            Total Receipts: {total}
          </span>
          {canAdd && (
            <button
              type="button"
              onClick={handleOpenModal}
              className="px-4 py-2 bg-primary-green hover:bg-primary-hover text-white text-xs sm:text-sm font-semibold rounded-lg shadow-sm transition inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Record Payment</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`p-3.5 rounded-lg text-sm border flex items-center gap-2.5 transition ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-leaf-green/40 text-primary-green dark:text-leaf-green'
              : 'bg-red-50 dark:bg-red-950/30 border-maroon/40 text-maroon dark:text-red-300'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-leaf-green" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-maroon" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Customer Receivables Summary (v_customer_balance) */}
      <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-lg p-4 shadow-card space-y-3">
        <div className="flex items-center justify-between border-b border-gray-200 dark:border-dark-border pb-2">
          <div className="flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-primary-green dark:text-leaf-green" />
            <h2 className="text-xs sm:text-sm font-bold text-charcoal-text dark:text-dark-text uppercase tracking-wide">
              Customer Open Balances (Receivables Ledger)
            </h2>
          </div>
          <span className="text-[11px] font-mono text-muted-text dark:text-dark-muted">
            {customerBalances.filter((c) => Number(c.total_balance ?? 0) > 0).length} accounts with balances
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
          {customerBalances
            .filter((c) => Number(c.total_balance ?? 0) > 0)
            .slice(0, 8)
            .map((c) => (
              <div
                key={c.custno}
                className="p-3 bg-gray-50 dark:bg-dark-bg/60 border border-gray-200 dark:border-dark-border rounded-lg text-xs space-y-1 hover:border-leaf-green/50 transition"
              >
                <div className="font-mono font-bold text-charcoal-text dark:text-dark-text flex items-center justify-between">
                  <span>{c.custno}</span>
                  <span className="text-[10px] text-muted-text truncate max-w-[120px] font-sans">
                    {c.custname}
                  </span>
                </div>
                <div className="text-maroon dark:text-red-300 font-mono font-bold text-sm">
                  ${Number(c.total_balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="text-[10px] text-muted-text dark:text-dark-muted">
                  Total Paid: ${Number(c.total_paid ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </div>
              </div>
            ))}
          {customerBalances.filter((c) => Number(c.total_balance ?? 0) > 0).length === 0 && (
            <p className="text-xs text-muted-text dark:text-dark-muted col-span-full py-2">
              All customer accounts are fully settled. No open receivables found.
            </p>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <form
        onSubmit={handleFilter}
        className="bg-white dark:bg-dark-surface p-3.5 rounded-lg border border-gray-200 dark:border-dark-border shadow-sm flex flex-wrap items-center gap-2.5 text-xs"
      >
        <div className="flex items-center gap-1.5 text-muted-text font-semibold uppercase text-[11px] mr-1">
          <Filter className="w-3.5 h-3.5 text-primary-green" />
          <span>Filters:</span>
        </div>

        <input
          placeholder="Trans No (e.g. TR0001)"
          value={filters.transNo}
          onChange={(e) => setFilters({ ...filters, transNo: e.target.value })}
          className="p-1.5 px-2.5 border border-gray-300 dark:border-dark-border rounded-md bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text w-36 focus:ring-1 focus:ring-primary-green"
        />

        <input
          placeholder="Cust No (e.g. C0001)"
          value={filters.custNo}
          onChange={(e) => setFilters({ ...filters, custNo: e.target.value })}
          className="p-1.5 px-2.5 border border-gray-300 dark:border-dark-border rounded-md bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text w-36 focus:ring-1 focus:ring-primary-green"
        />

        <input
          type="date"
          value={filters.dateFrom}
          onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
          className="p-1.5 px-2.5 border border-gray-300 dark:border-dark-border rounded-md bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
          title="Date From"
        />

        <input
          type="date"
          value={filters.dateTo}
          onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
          className="p-1.5 px-2.5 border border-gray-300 dark:border-dark-border rounded-md bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
          title="Date To"
        />

        <select
          value={filters.status}
          onChange={(e) =>
            setFilters({ ...filters, status: e.target.value as 'Active' | 'Inactive' | 'All' })
          }
          className="p-1.5 px-2.5 border border-gray-300 dark:border-dark-border rounded-md bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
        >
          <option value="All">All Statuses</option>
          <option value="Active">Active Only</option>
          <option value="Inactive">Voided (Inactive)</option>
        </select>

        <button
          type="submit"
          className="px-3.5 py-1.5 bg-primary-green hover:bg-primary-hover text-white font-medium rounded-md shadow-sm transition"
        >
          Apply Filters
        </button>
      </form>

      {/* Payments Table */}
      <div className="overflow-x-auto border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF7F0] dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border text-muted-text dark:text-dark-muted font-semibold tracking-wider">
            <tr>
              <th className="p-3">{renderSortHeader('OR No', 'orno')}</th>
              <th className="p-3">{renderSortHeader('Trans No', 'transno')}</th>
              <th className="p-3">{renderSortHeader('Customer', 'custname')}</th>
              <th className="p-3">{renderSortHeader('Pay Date', 'paydate')}</th>
              {canSeeStamp && (
                <th className="p-3">{renderSortHeader('Audit Stamp', 'stamp')}</th>
              )}
              <th className="p-3">{renderSortHeader('Amount', 'amount')}</th>
              <th className="p-3">{renderSortHeader('Status', 'status')}</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
            {sortedPayments.map((p) => {
              const isEditing = editingOrNo === p.orno
              return (
                <tr
                  key={p.orno}
                  className={`transition ${
                    p.is_deleted
                      ? 'bg-rose-50/30 dark:bg-rose-950/10 text-muted-text'
                      : 'hover:bg-gray-50/80 dark:hover:bg-dark-border/40'
                  }`}
                >
                  <td className="p-3 font-mono font-bold text-primary-green dark:text-leaf-green">
                    {p.orno}
                  </td>
                  <td className="p-3 font-mono text-charcoal-text dark:text-dark-text">
                    {p.transno}
                  </td>
                  <td className="p-3">
                    <span className="font-mono font-semibold text-charcoal-text dark:text-dark-text">
                      {p.sales?.custno}
                    </span>{' '}
                    {p.sales?.customer?.custname && (
                      <span className="text-muted-text dark:text-dark-muted">
                        — {p.sales.customer.custname}
                      </span>
                    )}
                  </td>
                  <td className="p-3 font-mono whitespace-nowrap">
                    {isEditing ? (
                      <input
                        type="date"
                        value={editForm.payDate}
                        onChange={(e) => setEditForm({ ...editForm, payDate: e.target.value })}
                        className="p-1 border border-gray-300 dark:border-dark-border rounded text-xs bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
                      />
                    ) : (
                      p.paydate
                    )}
                  </td>
                  {canSeeStamp && (
                    <td
                      className="p-3 font-mono text-[11px] text-muted-text dark:text-dark-muted max-w-[200px] truncate"
                      title={p.stamp || ''}
                    >
                      {p.stamp || '-'}
                    </td>
                  )}
                  <td className="p-3 font-mono font-bold text-charcoal-text dark:text-dark-text">
                    {isEditing ? (
                      <input
                        type="number"
                        step="0.01"
                        value={editForm.amount}
                        onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })}
                        className="p-1 border border-gray-300 dark:border-dark-border rounded text-xs w-28 bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
                      />
                    ) : (
                      `$${Number(p.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    )}
                  </td>
                  <td className="p-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-wide ${
                        p.is_deleted ? 'badge-blocked' : 'badge-active'
                      }`}
                    >
                      {p.is_deleted ? 'Voided' : 'Active'}
                    </span>
                  </td>
                  <td className="p-3 text-right space-x-1 whitespace-nowrap">
                    {isEditing ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleUpdate(p.orno)}
                          className="p-1.5 rounded bg-primary-green hover:bg-primary-hover text-white transition shadow-sm"
                          title="Save changes"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingOrNo(null)}
                          className="p-1.5 rounded bg-gray-200 dark:bg-dark-border hover:bg-gray-300 text-charcoal-text dark:text-dark-text transition"
                          title="Cancel editing"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1">
                        {canEdit && !p.is_deleted && (
                          <button
                            type="button"
                            onClick={() => startEdit(p)}
                            className="p-1.5 rounded hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-leaf-green hover:text-primary-green transition"
                            title="Edit payment"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        {canDel && !p.is_deleted && (
                          <button
                            type="button"
                            onClick={() => handleDelete(p.orno)}
                            className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-maroon hover:text-red-700 transition"
                            title="Void payment receipt"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                        {isAdmin && p.is_deleted && (
                          <button
                            type="button"
                            onClick={() => handleRestore(p.orno)}
                            className="p-1.5 rounded hover:bg-amber-50 dark:hover:bg-amber-950/40 text-banana-gold hover:text-amber-600 transition"
                            title="Restore voided payment"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              )
            })}
            {sortedPayments.length === 0 && (
              <tr>
                <td colSpan={canSeeStamp ? 8 : 7} className="p-8 text-center text-gray-400 dark:text-dark-muted">
                  No payment receipts found matching current filter criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Record Payment Dialog Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm"
        >
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl max-w-xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-gray-200 dark:border-dark-border flex items-center justify-between bg-[#FAF7F0] dark:bg-dark-bg">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-primary-green dark:text-leaf-green flex items-center justify-center shrink-0">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-charcoal-text dark:text-dark-text">
                    Record Official Receipt (OR)
                  </h3>
                  <p className="text-[11px] text-muted-text dark:text-dark-muted">
                    Post payment settlement for customer sales order
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-md transition"
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleRecordPayment} className="p-5 space-y-4 text-xs overflow-y-auto flex-1">
              {modalFeedback && (
                <div
                  className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
                    modalFeedback.type === 'ok'
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-leaf-green/40 text-primary-green dark:text-leaf-green'
                      : 'bg-red-50 dark:bg-red-950/30 border-maroon/40 text-maroon dark:text-red-300'
                  }`}
                >
                  {modalFeedback.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-leaf-green" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 text-maroon" />
                  )}
                  <span>{modalFeedback.text}</span>
                </div>
              )}

              {/* Selected Transaction Summary Card */}
              {selectedSaleInfo && (
                <div className="p-3 bg-emerald-50/50 dark:bg-emerald-950/20 border border-leaf-green/30 rounded-lg space-y-1 font-mono text-[11px]">
                  <div className="flex justify-between items-center text-charcoal-text dark:text-dark-text font-bold">
                    <span>Trans #{selectedSaleInfo.transno}</span>
                    <span className="text-primary-green dark:text-leaf-green">
                      Cust: {selectedSaleInfo.custno} {selectedSaleInfo.custname ? `(${selectedSaleInfo.custname})` : ''}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted-text dark:text-dark-muted pt-1 border-t border-leaf-green/20">
                    <span>Invoice Date: {selectedSaleInfo.salesdate}</span>
                    <span>Total: ${Number(selectedSaleInfo.total_amount ?? 0).toFixed(2)}</span>
                    <span className="font-bold text-maroon dark:text-red-300">
                      Open Balance: ${Number(selectedSaleInfo.open_balance ?? 0).toFixed(2)}
                    </span>
                  </div>
                </div>
              )}

              {/* Transaction Selector */}
              <div className="space-y-1">
                <label className="block font-semibold text-charcoal-text dark:text-dark-text">
                  Sales Transaction <span className="text-maroon">*</span>
                </label>
                <select
                  value={newPay.transNo}
                  onChange={(e) => setNewPay({ ...newPay, transNo: e.target.value })}
                  className="w-full p-2 border border-gray-300 dark:border-dark-border rounded-md bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                  required
                >
                  <option value="">Select Sales Transaction</option>
                  {saleBalances.map((s) => (
                    <option key={s.transno} value={s.transno}>
                      {s.transno} ({s.custno}) — Balance: ${Number(s.open_balance ?? 0).toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Payment Date & Mode */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block font-semibold text-charcoal-text dark:text-dark-text">
                    Payment Date <span className="text-maroon">*</span>
                  </label>
                  <input
                    type="date"
                    value={newPay.payDate}
                    onChange={(e) => setNewPay({ ...newPay, payDate: e.target.value })}
                    className="w-full p-2 border border-gray-300 dark:border-dark-border rounded-md bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-charcoal-text dark:text-dark-text">
                    Payment Mode <span className="text-maroon">*</span>
                  </label>
                  <select
                    value={newPay.payMode}
                    onChange={(e) => setNewPay({ ...newPay, payMode: e.target.value as PayMode })}
                    className="w-full p-2 border border-gray-300 dark:border-dark-border rounded-md bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                  >
                    <option value="CASH">CASH</option>
                    <option value="CREDIT">CREDIT</option>
                    <option value="CHECK">CHECK</option>
                  </select>
                </div>
              </div>

              {/* Amount & Check Number */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block font-semibold text-charcoal-text dark:text-dark-text">
                    Payment Amount ($) <span className="text-maroon">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={newPay.amount}
                    onChange={(e) => setNewPay({ ...newPay, amount: e.target.value })}
                    className="w-full p-2 border border-gray-300 dark:border-dark-border rounded-md bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text font-mono font-bold focus:ring-1 focus:ring-primary-green"
                    required
                  />
                </div>

                {newPay.payMode === 'CHECK' ? (
                  <div className="space-y-1">
                    <label className="block font-semibold text-charcoal-text dark:text-dark-text">
                      Check Number <span className="text-maroon">*</span>
                    </label>
                    <input
                      placeholder="e.g. CHK-9908"
                      value={newPay.chkNo}
                      onChange={(e) => setNewPay({ ...newPay, chkNo: e.target.value })}
                      className="w-full p-2 border border-gray-300 dark:border-dark-border rounded-md bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text font-mono focus:ring-1 focus:ring-primary-green"
                      required
                    />
                  </div>
                ) : (
                  <div className="hidden sm:block" />
                )}
              </div>

              {/* Modal Footer Buttons */}
              <div className="pt-3 border-t border-gray-200 dark:border-dark-border flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 border border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300 font-medium rounded-md hover:bg-gray-100 dark:hover:bg-dark-border transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 bg-primary-green hover:bg-primary-hover text-white font-bold rounded-md transition shadow-sm flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <span>Posting...</span>
                  ) : (
                    <>
                      <Receipt className="w-3.5 h-3.5" />
                      <span>Post Official Receipt</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
