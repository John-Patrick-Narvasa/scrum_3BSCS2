'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  updateSaleHeaderAction,
  deleteSaleAction,
  restoreSaleAction,
  getSaleDetailsAction,
  addSaleLineAction,
  updateSaleLineAction,
  deleteSaleLineAction,
  restoreSaleLineAction,
} from '@/lib/actions/sales.actions'
import NewOrderForm from '../new-order/NewOrderForm'
import {
  ShoppingCart,
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  RotateCcw,
  ChevronsUpDown,
  ChevronUp,
  ChevronDown,
  X,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  FileText,
  CreditCard,
  Check,
} from 'lucide-react'

interface Props {
  initialSales: any[]
  total: number
  lookups: {
    customers: { custno: string; custname: string | null }[]
    employees: { empno: string; firstname: string | null; lastname: string | null }[]
    products: { prodcode: string; description: string | null; currentPrice: number | null }[]
  }
  role: string
  rights: string[]
  initialFilters: {
    q: string
    custNo: string
    dateFrom: string
    dateTo: string
    status: 'Active' | 'Inactive' | 'All'
  }
}

type SortField = 'transno' | 'salesdate' | 'custno' | 'sale_total' | 'balance' | 'status'

export default function OrdersManager({
  initialSales,
  total,
  lookups,
  role,
  rights,
  initialFilters,
}: Props) {
  const router = useRouter()
  const isAdmin = role === 'admin' || role === 'superadmin'
  const canAddSale = isAdmin || rights.includes('SALE_ADD')
  const canEditSale = isAdmin || rights.includes('SALE_EDIT')
  const canDelSale = isAdmin || rights.includes('SALE_DEL')
  const canViewLines = isAdmin || rights.includes('SDTL_VIEW')
  const canAddLine = isAdmin || rights.includes('SDTL_ADD')
  const canEditLine = isAdmin || rights.includes('SDTL_EDIT')
  const canDelLine = isAdmin || rights.includes('SDTL_DEL')

  const [filters, setFilters] = useState(initialFilters)
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err'
    text: string
    details?: string[]
  } | null>(null)
  const [showDetails, setShowDetails] = useState(false)

  // Modals
  const [isNewOrderModalOpen, setIsNewOrderModalOpen] = useState(false)
  const [deleteConfirmSale, setDeleteConfirmSale] = useState<any | null>(null)
  const [editingSale, setEditingSale] = useState<any | null>(null)
  const [inspectedOrder, setInspectedOrder] = useState<any | null>(null)
  const [orderLines, setOrderLines] = useState<any[]>([])
  const [loadingLines, setLoadingLines] = useState(false)

  // Header editing form
  const [editHeaderForm, setEditHeaderForm] = useState({
    salesDate: '',
    custNo: '',
    empNo: '',
  })

  // Line mutation inside modal
  const [newLine, setNewLine] = useState({
    prodCode: lookups.products[0]?.prodcode ?? '',
    quantity: 1,
  })
  const [editingLineProd, setEditingLineProd] = useState<string | null>(null)
  const [editLineQty, setEditLineQty] = useState<number>(1)
  const [lineFeedback, setLineFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  )

  // Order lines sorting
  type LineSortField = 'prodcode' | 'description' | 'quantity' | 'unitprice' | 'amount'
  const [lineSortField, setLineSortField] = useState<LineSortField>('prodcode')
  const [lineSortAsc, setLineSortAsc] = useState(true)

  function handleLineSort(field: LineSortField) {
    if (lineSortField === field) {
      setLineSortAsc(!lineSortAsc)
    } else {
      setLineSortField(field)
      setLineSortAsc(true)
    }
  }

  const sortedLines = useMemo(() => {
    return [...orderLines].sort((a, b) => {
      let valA: any = a[lineSortField]
      let valB: any = b[lineSortField]
      if (lineSortField === 'description') {
        valA = a.product?.description || a.description || ''
        valB = b.product?.description || b.description || ''
      }
      if (typeof valA === 'string') {
        return lineSortAsc ? String(valA).localeCompare(String(valB)) : String(valB).localeCompare(String(valA))
      }
      return lineSortAsc ? Number(valA) - Number(valB) : Number(valB) - Number(valA)
    })
  }, [orderLines, lineSortField, lineSortAsc])

  // Sorting
  const [sortField, setSortField] = useState<SortField>('transno')
  const [sortAsc, setSortAsc] = useState(false) // Default newest orders first

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortAsc(!sortAsc)
    } else {
      setSortField(field)
      setSortAsc(true)
    }
  }

  const sortedSales = useMemo(() => {
    return [...initialSales].sort((a, b) => {
      let valA: string | number = ''
      let valB: string | number = ''

      if (sortField === 'transno') {
        valA = a.transno
        valB = b.transno
      } else if (sortField === 'salesdate') {
        valA = a.salesdate || ''
        valB = b.salesdate || ''
      } else if (sortField === 'custno') {
        valA = a.custno || ''
        valB = b.custno || ''
      } else if (sortField === 'sale_total') {
        valA = Number(a.sale_total ?? 0)
        valB = Number(b.sale_total ?? 0)
      } else if (sortField === 'balance') {
        valA = Number(a.balance ?? 0)
        valB = Number(b.balance ?? 0)
      } else if (sortField === 'status') {
        valA = a.is_deleted ? 'Inactive' : 'Active'
        valB = b.is_deleted ? 'Inactive' : 'Active'
      }

      if (valA < valB) return sortAsc ? -1 : 1
      if (valA > valB) return sortAsc ? 1 : -1
      return 0
    })
  }, [initialSales, sortField, sortAsc])

  function handleFilter(e: React.FormEvent) {
    e.preventDefault()
    const params = new URLSearchParams()
    if (filters.q) params.set('q', filters.q)
    if (filters.custNo) params.set('custNo', filters.custNo)
    if (filters.dateFrom) params.set('dateFrom', filters.dateFrom)
    if (filters.dateTo) params.set('dateTo', filters.dateTo)
    if (filters.status) params.set('status', filters.status)
    router.push(`/dashboard/sales/orders?${params.toString()}`)
  }

  function startHeaderEdit(s: any) {
    setEditingSale(s)
    setEditHeaderForm({
      salesDate: s.salesdate ?? '',
      custNo: s.custno ?? '',
      empNo: s.empno ?? '',
    })
  }

  async function handleSaveHeader(e: React.FormEvent) {
    e.preventDefault()
    if (!editingSale) return
    setFeedback(null)
    const res = await updateSaleHeaderAction({ transNo: editingSale.transno, ...editHeaderForm })
    if (res.success) {
      setFeedback({ type: 'ok', text: res.message! })
      setEditingSale(null)
      router.refresh()
    } else {
      setFeedback({ type: 'err', text: res.error || JSON.stringify(res.errors) })
    }
  }

  async function handleConfirmDelete() {
    if (!deleteConfirmSale) return
    const transNo = deleteConfirmSale.transno
    setFeedback(null)
    setShowDetails(false)

    const res = await deleteSaleAction({ transNo })
    setDeleteConfirmSale(null)

    if (res.success) {
      setFeedback({ type: 'ok', text: res.message! })
      router.refresh()
    } else {
      const errText = res.error || 'Cannot void sales order.'
      const details: string[] = []
      if (errText.toLowerCase().includes('payment') || errText.toLowerCase().includes('foreign') || errText.toLowerCase().includes('child')) {
        details.push('Active payment receipts already posted against this sales transaction.')
        details.push('Non-zero collected payments must be adjusted before voiding.')
      }
      setFeedback({
        type: 'err',
        text: errText,
        details: details.length > 0 ? details : undefined,
      })
    }
  }

  async function handleRestoreSale(transNo: string) {
    setFeedback(null)
    const res = await restoreSaleAction({ transNo })
    setFeedback(res.success ? { type: 'ok', text: res.message! } : { type: 'err', text: res.error! })
    if (res.success) router.refresh()
  }

  async function loadLinesForOrder(sale: any) {
    setInspectedOrder(sale)
    setLineFeedback(null)
    setLoadingLines(true)
    const res = await getSaleDetailsAction(sale.transno)
    setLoadingLines(false)
    if (res.success && res.data) {
      setOrderLines(res.data)
    } else {
      setLineFeedback({ type: 'err', text: res.error || 'Could not load line items' })
    }
  }

  async function handleAddLine(e: React.FormEvent) {
    e.preventDefault()
    if (!inspectedOrder) return
    setLineFeedback(null)
    const res = await addSaleLineAction({
      transNo: inspectedOrder.transno,
      prodCode: newLine.prodCode,
      quantity: Number(newLine.quantity),
    })
    if (res.success) {
      setLineFeedback({ type: 'ok', text: res.message! })
      await loadLinesForOrder(inspectedOrder)
      router.refresh()
    } else {
      setLineFeedback({
        type: 'err',
        text:
          res.error ||
          (res.errors ? Object.values(res.errors).flat().join(', ') : 'Failed to add line item'),
      })
    }
  }

  async function handleUpdateLine(prodCode: string) {
    if (!inspectedOrder) return
    setLineFeedback(null)
    const res = await updateSaleLineAction({
      transNo: inspectedOrder.transno,
      prodCode,
      quantity: Number(editLineQty),
    })
    if (res.success) {
      setLineFeedback({ type: 'ok', text: res.message! })
      setEditingLineProd(null)
      await loadLinesForOrder(inspectedOrder)
      router.refresh()
    } else {
      setLineFeedback({
        type: 'err',
        text:
          res.error ||
          (res.errors ? Object.values(res.errors).flat().join(', ') : 'Failed to update line item'),
      })
    }
  }

  async function handleDeleteLine(prodCode: string) {
    if (!inspectedOrder) return
    setLineFeedback(null)
    const res = await deleteSaleLineAction({
      transNo: inspectedOrder.transno,
      prodCode,
    })
    if (res.success) {
      setLineFeedback({ type: 'ok', text: res.message! })
      await loadLinesForOrder(inspectedOrder)
      router.refresh()
    } else {
      setLineFeedback({ type: 'err', text: res.error! })
    }
  }

  async function handleRestoreLine(prodCode: string) {
    if (!inspectedOrder) return
    setLineFeedback(null)
    const res = await restoreSaleLineAction({
      transNo: inspectedOrder.transno,
      prodCode,
    })
    if (res.success) {
      setLineFeedback({ type: 'ok', text: res.message! })
      await loadLinesForOrder(inspectedOrder)
      router.refresh()
    } else {
      setLineFeedback({ type: 'err', text: res.error! })
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-lg p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-primary-green dark:text-leaf-green" />
            <h1 className="text-xl sm:text-2xl font-bold text-charcoal-text dark:text-dark-text tracking-tight">
              Sales Orders & Invoicing
            </h1>
          </div>
          <p className="text-xs text-muted-text dark:text-dark-muted mt-1">
            Role: <span className="font-mono font-semibold text-primary-green dark:text-leaf-green">{role}</span> • Total Orders: {total}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Link
            href="/dashboard/sales/payments"
            className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-dark-bg dark:hover:bg-dark-border border border-gray-300 dark:border-dark-border rounded-lg text-xs font-semibold transition inline-flex items-center gap-1.5"
          >
            <CreditCard className="w-4 h-4 text-primary-green" />
            <span>Payments</span>
          </Link>
          {canAddSale && (
            <button
              type="button"
              onClick={() => setIsNewOrderModalOpen(true)}
              className="px-4 py-2 bg-primary-green hover:bg-primary-hover text-white text-xs font-bold rounded-lg transition shadow-sm inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>New Order</span>
            </button>
          )}
        </div>
      </div>

      {/* Feedback Alert with Read More */}
      {feedback && (
        <div
          role="alert"
          className={`p-3.5 rounded-lg text-xs border flex flex-col gap-2 transition ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-leaf-green text-primary-green dark:text-leaf-green'
              : 'bg-red-50 dark:bg-red-950/30 border-maroon text-maroon dark:text-red-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-leaf-green" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-maroon" />
              )}
              <span className="font-semibold">{feedback.text}</span>
            </div>
            {feedback.details && (
              <button
                type="button"
                onClick={() => setShowDetails(!showDetails)}
                className="underline font-bold text-xs hover:opacity-80"
              >
                {showDetails ? 'Hide details' : 'Read more'}
              </button>
            )}
          </div>
          {showDetails && feedback.details && (
            <div className="pl-6 pt-1 space-y-1 text-[11px] border-t border-maroon/20 mt-1">
              <span className="font-bold">Related blocking constraints:</span>
              <ul className="list-disc pl-4 space-y-0.5">
                {feedback.details.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Search & Filter Bar with Add Button Beside */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-dark-surface p-3.5 rounded-lg border border-gray-200 dark:border-dark-border shadow-card">
        <form onSubmit={handleFilter} className="flex flex-1 flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              placeholder="Search Trans No (e.g., TR0001)..."
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
            />
          </div>

          <select
            value={filters.custNo}
            onChange={(e) => setFilters({ ...filters, custNo: e.target.value })}
            className="p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text max-w-[160px]"
          >
            <option value="">All Customers</option>
            {lookups.customers.map((c) => (
              <option key={c.custno} value={c.custno}>
                {c.custno} - {c.custname}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={filters.dateFrom}
            onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
            className="p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
          />

          <input
            type="date"
            value={filters.dateTo}
            onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
            className="p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
          />

          <select
            value={filters.status}
            onChange={(e) =>
              setFilters({ ...filters, status: e.target.value as any })
            }
            className="p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active Only</option>
            <option value="Inactive">Voided (Inactive)</option>
          </select>

          <button
            type="submit"
            className="px-4 py-1.5 bg-primary-green text-white text-xs font-semibold rounded hover:bg-primary-hover transition shadow-sm"
          >
            Filter
          </button>
        </form>

        {canAddSale && (
          <button
            type="button"
            onClick={() => setIsNewOrderModalOpen(true)}
            className="px-3 py-1.5 bg-banana-gold text-charcoal-text text-xs font-bold rounded hover:bg-banana-hover transition shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Order</span>
          </button>
        )}
      </div>

      {/* Orders Table with Clickable Column Sorting */}
      <div className="overflow-x-auto border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF7F0] dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border uppercase text-muted-text dark:text-dark-muted font-semibold tracking-wider select-none">
            <tr>
              <th className="p-3 cursor-pointer hover:text-charcoal-text" onClick={() => handleSort('transno')}>
                <div className="flex items-center gap-1">
                  <span>Trans No</span>
                  {sortField === 'transno' ? (
                    sortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                  ) : (
                    <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                  )}
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-charcoal-text" onClick={() => handleSort('salesdate')}>
                <div className="flex items-center gap-1">
                  <span>Sales Date</span>
                  {sortField === 'salesdate' ? (
                    sortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                  ) : (
                    <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                  )}
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-charcoal-text" onClick={() => handleSort('custno')}>
                <div className="flex items-center gap-1">
                  <span>Customer</span>
                  {sortField === 'custno' ? (
                    sortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                  ) : (
                    <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                  )}
                </div>
              </th>
              <th className="p-3">Salesperson</th>
              <th className="p-3 text-right cursor-pointer hover:text-charcoal-text" onClick={() => handleSort('sale_total')}>
                <div className="flex items-center justify-end gap-1">
                  <span>Sale Total</span>
                  {sortField === 'sale_total' ? (
                    sortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                  ) : (
                    <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                  )}
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-charcoal-text" onClick={() => handleSort('status')}>
                <div className="flex items-center gap-1">
                  <span>Status</span>
                  {sortField === 'status' ? (
                    sortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                  ) : (
                    <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                  )}
                </div>
              </th>

              {/* Status and Audit Stamp Columns (Admin & Superadmin Only §4 & §7) */}
              {isAdmin && (
                <>
                  <th className="p-3">Record Status</th>
                  <th className="p-3">Audit Stamp</th>
                </>
              )}

              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
            {sortedSales.length === 0 ? (
              <tr>
                <td colSpan={isAdmin ? 9 : 7} className="p-6 text-center text-gray-400">
                  No sales order records found.
                </td>
              </tr>
            ) : (
              sortedSales.map((s) => {
                const isVoided = s.is_deleted

                return (
                  <tr
                    key={s.transno}
                    className={`transition ${
                      isVoided
                        ? 'bg-rose-50/40 dark:bg-rose-950/10 text-gray-500'
                        : inspectedOrder?.transno === s.transno
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/20'
                        : 'hover:bg-gray-50/80 dark:hover:bg-dark-border/40'
                    }`}
                  >
                    <td className="p-3 font-mono font-bold text-primary-green dark:text-leaf-green">
                      {s.transno}
                    </td>
                    <td className="p-3 font-mono text-xs">{s.salesdate}</td>
                    <td className="p-3">
                      <span className="font-mono font-bold">{s.custno}</span>{' '}
                      <span className="text-muted-text font-normal">
                        {s.customer?.custname ? `— ${s.customer.custname}` : ''}
                      </span>
                    </td>
                    <td className="p-3">
                      <span className="font-mono">{s.empno}</span>{' '}
                      <span className="text-muted-text font-normal">
                        {s.employee?.lastname ? `(${s.employee.lastname})` : ''}
                      </span>
                    </td>
                    <td className="p-3 text-right font-mono font-semibold">
                      ₱{Number(s.sale_total ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="p-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          s.is_deleted ? 'badge-inactive' : 'badge-active'
                        }`}
                      >
                        {s.is_deleted ? 'Voided' : 'Active'}
                      </span>
                    </td>

                    {/* Admin / Superadmin Audit Columns */}
                    {isAdmin && (
                      <>
                        <td className="p-3 font-mono text-[11px]">
                          <span
                            className={`px-1.5 py-0.5 rounded font-bold ${
                              s.record_status === 'ACTIVE' || (!s.is_deleted && !s.record_status)
                                ? 'bg-emerald-100 text-primary-green dark:bg-emerald-950 dark:text-leaf-green'
                                : 'bg-red-100 text-maroon'
                            }`}
                          >
                            {s.record_status || (s.is_deleted ? 'INACTIVE' : 'ACTIVE')}
                          </span>
                        </td>
                        <td className="p-3 font-mono text-[11px] text-muted-text dark:text-dark-muted max-w-[200px] truncate" title={s.stamp || ''}>
                          {s.stamp || '-'}
                        </td>
                      </>
                    )}

                    {/* Action Icon Buttons with Tooltips */}
                    <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                      {/* Lines Inspection Modal */}
                      {canViewLines && (
                        <button
                          type="button"
                          onClick={() => loadLinesForOrder(s)}
                          className="p-1.5 text-purple-600 hover:text-purple-800 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/40 rounded transition"
                          title="View Order Lines & Pricing"
                          aria-label="View Order Lines"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      )}

                      {/* Edit Header */}
                      {canEditSale && !isVoided && (
                        <button
                          type="button"
                          onClick={() => startHeaderEdit(s)}
                          className="p-1.5 text-leaf-green hover:text-emerald-800 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded transition"
                          title="Edit Sales Order Header"
                          aria-label="Edit Order"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}

                      {/* Void / Delete Order Modal */}
                      {canDelSale && !isVoided && (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmSale(s)}
                          className="p-1.5 text-maroon hover:text-red-800 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition"
                          title="Void Sales Order"
                          aria-label="Void Order"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      {/* Restore Order */}
                      {isAdmin && isVoided && (
                        <button
                          type="button"
                          onClick={() => handleRestoreSale(s.transno)}
                          className="p-1.5 text-banana-gold hover:text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded transition"
                          title="Restore Voided Order"
                          aria-label="Restore Order"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL 1: Sales New Order Modal */}
      {isNewOrderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-gray-200 dark:border-dark-border flex items-center justify-between bg-[#FAF7F0] dark:bg-dark-bg">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-primary-green" />
                <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text">
                  Create New Sales Order
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsNewOrderModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto flex-1">
              <NewOrderForm
                customers={lookups.customers}
                employees={lookups.employees}
                products={lookups.products.map((p) => ({
                  prodcode: p.prodcode,
                  description: p.description,
                  unit: 'pc',
                  currentPrice: p.currentPrice,
                }))}
                role={role}
                rights={rights}
                onSuccess={() => {
                  setIsNewOrderModalOpen(false)
                  router.refresh()
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Edit Sales Header Modal */}
      {editingSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text flex items-center gap-2">
                <Pencil className="w-5 h-5 text-leaf-green" />
                <span>Edit Order Header: {editingSale.transno}</span>
              </h2>
              <button
                type="button"
                onClick={() => setEditingSale(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveHeader} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Sales Transaction Date</label>
                <input
                  type="date"
                  value={editHeaderForm.salesDate}
                  onChange={(e) =>
                    setEditHeaderForm({ ...editHeaderForm, salesDate: e.target.value })
                  }
                  className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Customer Account</label>
                <select
                  value={editHeaderForm.custNo}
                  onChange={(e) =>
                    setEditHeaderForm({ ...editHeaderForm, custNo: e.target.value })
                  }
                  className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                  required
                >
                  {lookups.customers.map((c) => (
                    <option key={c.custno} value={c.custno}>
                      {c.custno} - {c.custname}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Assigned Salesperson</label>
                <select
                  value={editHeaderForm.empNo}
                  onChange={(e) =>
                    setEditHeaderForm({ ...editHeaderForm, empNo: e.target.value })
                  }
                  className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                  required
                >
                  {lookups.employees.map((emp) => (
                    <option key={emp.empno} value={emp.empno}>
                      {emp.empno} - {emp.lastname}, {emp.firstname}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setEditingSale(null)}
                  className="px-4 py-2 border rounded-lg font-semibold hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary-green hover:bg-primary-hover text-white rounded-lg font-bold shadow-sm"
                >
                  Save Header
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Dedicated Void Confirmation Modal */}
      {deleteConfirmSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/40 text-maroon flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6 text-maroon" />
            </div>

            <div className="text-center space-y-1">
              <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text">
                Confirm Sales Order Void
              </h2>
              <p className="text-xs text-muted-text dark:text-dark-muted">
                Are you sure you want to void order{' '}
                <strong className="font-mono text-charcoal-text dark:text-dark-text">
                  {deleteConfirmSale.transno}
                </strong>{' '}
                (Customer {deleteConfirmSale.custno})?
              </p>
            </div>

            <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-maroon/20 rounded-lg text-xs text-maroon leading-relaxed">
              In accordance with System Instructions §3: Order status will become INACTIVE (soft-deleted). Refused if payments have already been collected against this transaction.
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmSale(null)}
                className="px-4 py-2 border rounded-lg text-xs font-semibold hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-maroon hover:bg-red-800 text-white rounded-lg text-xs font-bold shadow-sm"
              >
                Yes, Void Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Order Lines Inspection Modal */}
      {inspectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-gray-200 dark:border-dark-border flex items-center justify-between bg-[#FAF7F0] dark:bg-dark-bg">
              <div className="flex items-center gap-2">
                <Eye className="w-5 h-5 text-purple-600" />
                <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text">
                  Line Items: Order {inspectedOrder.transno}
                </h2>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-gray-200 dark:bg-dark-border font-bold">
                  Date: {inspectedOrder.salesdate}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setInspectedOrder(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
              {/* Modal Internal Feedback */}
              {lineFeedback && (
                <div
                  role="alert"
                  className={`p-3 rounded-lg text-xs border flex items-center gap-2 ${
                    lineFeedback.type === 'ok'
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-leaf-green text-primary-green dark:text-leaf-green'
                      : 'bg-red-50 dark:bg-red-950/30 border-maroon text-maroon dark:text-red-300'
                  }`}
                >
                  {lineFeedback.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-leaf-green" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 text-maroon" />
                  )}
                  <span>{lineFeedback.text}</span>
                </div>
              )}

              {/* Add New Line to Existing Order */}
              {canAddLine && !inspectedOrder.is_deleted && (
                <form
                  onSubmit={handleAddLine}
                  className="p-3.5 border border-gray-200 dark:border-dark-border rounded-lg bg-gray-50/70 dark:bg-dark-bg space-y-2 text-xs"
                >
                  <span className="font-bold text-primary-green block">
                    Append Line Item to Order
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-8">
                      <select
                        value={newLine.prodCode}
                        onChange={(e) => setNewLine({ ...newLine, prodCode: e.target.value })}
                        className="w-full p-2 border rounded bg-white dark:bg-dark-surface font-mono"
                        required
                      >
                        {lookups.products.map((p) => {
                          const isAlreadyInOrder = orderLines.some((l) => l.prodcode === p.prodcode && !l.is_deleted)
                          return (
                            <option
                              key={p.prodcode}
                              value={p.prodcode}
                              disabled={isAlreadyInOrder}
                              className={isAlreadyInOrder ? 'opacity-30 text-gray-400' : ''}
                            >
                              {p.prodcode} — {p.description}{' '}
                              {isAlreadyInOrder ? '(Already in order)' : ''} (₱
                              {p.currentPrice?.toFixed(2) ?? '0.00'})
                            </option>
                          )
                        })}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        min={1}
                        value={newLine.quantity}
                        onChange={(e) => setNewLine({ ...newLine, quantity: Number(e.target.value) })}
                        className="w-full p-2 border rounded bg-white dark:bg-dark-surface text-center"
                        placeholder="Qty"
                        required
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        className="w-full py-2 bg-primary-green hover:bg-primary-hover text-white rounded font-bold transition shadow-sm inline-flex items-center justify-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Row</span>
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Order Lines Table */}
              <div className="border border-gray-200 dark:border-dark-border rounded-lg overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#FAF7F0] dark:bg-dark-bg uppercase text-muted-text font-semibold">
                    <tr>
                      <th
                        className="p-2.5 cursor-pointer hover:text-charcoal-text dark:hover:text-dark-text"
                        onClick={() => handleLineSort('prodcode')}
                      >
                        <div className="flex items-center gap-1">
                          <span>SKU</span>
                          {lineSortField === 'prodcode' ? (
                            lineSortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                          ) : (
                            <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                          )}
                        </div>
                      </th>
                      <th
                        className="p-2.5 cursor-pointer hover:text-charcoal-text dark:hover:text-dark-text"
                        onClick={() => handleLineSort('description')}
                      >
                        <div className="flex items-center gap-1">
                          <span>Description</span>
                          {lineSortField === 'description' ? (
                            lineSortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                          ) : (
                            <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                          )}
                        </div>
                      </th>
                      <th
                        className="p-2.5 text-center cursor-pointer hover:text-charcoal-text dark:hover:text-dark-text"
                        onClick={() => handleLineSort('quantity')}
                      >
                        <div className="flex items-center justify-center gap-1">
                          <span>Qty</span>
                          {lineSortField === 'quantity' ? (
                            lineSortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                          ) : (
                            <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                          )}
                        </div>
                      </th>
                      <th
                        className="p-2.5 text-right cursor-pointer hover:text-charcoal-text dark:hover:text-dark-text"
                        onClick={() => handleLineSort('unitprice')}
                      >
                        <div className="flex items-center justify-end gap-1">
                          <span>Unit Price</span>
                          {lineSortField === 'unitprice' ? (
                            lineSortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                          ) : (
                            <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                          )}
                        </div>
                      </th>
                      <th
                        className="p-2.5 text-right cursor-pointer hover:text-charcoal-text dark:hover:text-dark-text"
                        onClick={() => handleLineSort('amount')}
                      >
                        <div className="flex items-center justify-end gap-1">
                          <span>Extended Amount</span>
                          {lineSortField === 'amount' ? (
                            lineSortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                          ) : (
                            <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                          )}
                        </div>
                      </th>
                      <th className="p-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                    {loadingLines ? (
                      <tr>
                        <td colSpan={6} className="p-4 text-center text-muted-text">Loading order lines...</td>
                      </tr>
                    ) : sortedLines.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-4 text-center text-muted-text">No line items on this order.</td>
                      </tr>
                    ) : (
                      sortedLines.map((line) => {
                        const isLineEditing = editingLineProd === line.prodcode

                        return (
                          <tr
                            key={line.prodcode}
                            className={line.is_deleted ? 'bg-red-50/40 text-gray-400' : 'hover:bg-gray-50/50'}
                          >
                            <td className="p-2.5 font-mono font-bold text-primary-green">{line.prodcode}</td>
                            <td className="p-2.5 font-medium">{line.product?.description || line.description}</td>
                            <td className="p-2.5 text-center font-mono">
                              {isLineEditing ? (
                                <input
                                  type="number"
                                  min={1}
                                  value={editLineQty}
                                  onChange={(e) => setEditLineQty(Number(e.target.value))}
                                  className="w-16 p-1 border rounded text-center"
                                />
                              ) : (
                                line.quantity
                              )}
                            </td>
                            <td className="p-2.5 text-right font-mono">
                              ₱{Number(line.unitprice).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="p-2.5 text-right font-mono font-bold text-charcoal-text dark:text-dark-text">
                              ₱{Number(line.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="p-2.5 text-right space-x-1.5 whitespace-nowrap">
                              {isLineEditing ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateLine(line.prodcode)}
                                    className="p-1.5 bg-leaf-green hover:bg-emerald-700 text-white rounded transition"
                                    title="Save changes"
                                    aria-label="Save"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingLineProd(null)}
                                    className="p-1.5 border border-gray-300 dark:border-dark-border text-gray-500 hover:bg-gray-100 rounded transition"
                                    title="Cancel edit"
                                    aria-label="Cancel"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              ) : (
                                <>
                                  {canEditLine && !line.is_deleted && !inspectedOrder.is_deleted && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingLineProd(line.prodcode)
                                        setEditLineQty(line.quantity)
                                      }}
                                      className="p-1.5 text-leaf-green hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded transition"
                                      title="Edit Quantity"
                                      aria-label="Edit Quantity"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {canDelLine && !line.is_deleted && !inspectedOrder.is_deleted && sortedLines.filter((l) => !l.is_deleted).length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteLine(line.prodcode)}
                                      className="p-1.5 text-maroon hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition"
                                      title="Remove Line"
                                      aria-label="Remove Line"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {isAdmin && line.is_deleted && (
                                    <button
                                      type="button"
                                      onClick={() => handleRestoreLine(line.prodcode)}
                                      className="p-1.5 text-banana-gold hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded transition"
                                      title="Restore Line"
                                      aria-label="Restore Line"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </>
                              )}
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="p-4 border-t border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg flex items-center justify-between">
              <span className="text-xs text-muted-text">
                Unit prices are locked dynamically via Postgres <code className="font-mono">get_price_as_of()</code>
              </span>
              <button
                type="button"
                onClick={() => setInspectedOrder(null)}
                className="px-4 py-2 bg-gray-900 text-white text-xs font-semibold rounded-lg hover:bg-black transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
