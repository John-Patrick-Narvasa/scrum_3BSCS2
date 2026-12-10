'use client'

import { useState, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  createCustomerAction,
  updateCustomerAction,
  deleteCustomerAction,
  restoreCustomerAction,
} from '@/lib/actions/customer.actions'
import { Database } from '@/types/database.types'
import {
  Users,
  Plus,
  Search,
  Check,
  X,
  RotateCcw,
  Pencil,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import { SortChevron } from '@/components/SortChevron'
import ModalErrorBanner from '@/components/ModalErrorBanner'

type CustomerRow = Database['public']['Tables']['customer']['Row']

interface AddressParts {
  street: string
  barangay: string
  city: string
  province: string
}

const EMPTY_ADDRESS_PARTS: AddressParts = {
  street: '',
  barangay: '',
  city: '',
  province: '',
}

function formatAddressParts(parts: AddressParts): string {
  return [parts.street, parts.barangay, parts.city, parts.province]
    .map((p) => p.trim())
    .filter(Boolean)
    .join(', ')
}

function parseAddressParts(address: string | null | undefined): AddressParts {
  if (!address) return { ...EMPTY_ADDRESS_PARTS }
  const parts = address
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
  if (parts.length === 0) return { ...EMPTY_ADDRESS_PARTS }
  if (parts.length === 1) return { street: '', barangay: '', city: parts[0], province: '' }
  if (parts.length === 2) return { street: parts[0], barangay: '', city: parts[1], province: '' }
  if (parts.length === 3) return { street: parts[0], barangay: '', city: parts[1], province: parts[2] }
  return {
    street: parts[0],
    barangay: parts[1],
    city: parts[2],
    province: parts.slice(3).join(', '),
  }
}

function AddressFieldsGroup({
  value,
  onChange,
}: {
  value: AddressParts
  onChange: (next: AddressParts) => void
}) {
  const combined = formatAddressParts(value)
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block font-semibold">
          Billing Address <span className="text-[11px] font-normal text-muted-text">(at least one field required)</span>
        </label>
        <span className={`text-[11px] font-mono ${combined.length > 50 ? 'text-maroon font-bold' : 'text-muted-text'}`}>
          {combined.length}/50
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input
          placeholder="Street / Bldg / Unit (optional)"
          value={value.street}
          onChange={(e) => onChange({ ...value, street: e.target.value })}
          className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
        />
        <input
          placeholder="Barangay / District (optional)"
          value={value.barangay}
          onChange={(e) => onChange({ ...value, barangay: e.target.value })}
          className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
        />
        <input
          placeholder="City / Municipality"
          value={value.city}
          onChange={(e) => onChange({ ...value, city: e.target.value })}
          className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
        />
        <input
          placeholder="Province / Region (optional)"
          value={value.province}
          onChange={(e) => onChange({ ...value, province: e.target.value })}
          className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
        />
      </div>
      {combined && (
        <p className="text-[11px] text-muted-text truncate">
          Saved as: <span className="font-mono text-charcoal-text dark:text-dark-text">{combined}</span>
        </p>
      )}
    </div>
  )
}

interface Props {
  initialCustomers: CustomerRow[]
  total: number
  role: string
  rights: string[]
  initialQuery: string
  initialStatus: 'Active' | 'Inactive' | 'All'
}

type SortField = 'custno' | 'custname' | 'address' | 'payterm' | 'status' | 'stamp'

export default function CustomerManager({
  initialCustomers,
  total,
  role,
  rights,
  initialQuery,
  initialStatus,
}: Props) {
  const router = useRouter()
  const isAdmin = role === 'admin' || role === 'superadmin'
  const canSeeStamp = isAdmin
  const canAdd = isAdmin || rights.includes('CUST_ADD')
  const canEdit = isAdmin || rights.includes('CUST_EDIT')
  const canDel = isAdmin || rights.includes('CUST_DEL')

  const [customers, setCustomers] = useState(initialCustomers)
  useEffect(() => {
    setCustomers(initialCustomers)
  }, [initialCustomers])

  const [q, setQ] = useState(initialQuery)
  const [status, setStatus] = useState<'Active' | 'Inactive' | 'All'>(initialStatus)
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err'
    text: string
    details?: string[]
  } | null>(null)
  const [showDetails, setShowDetails] = useState(false)

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [deleteConfirmCust, setDeleteConfirmCust] = useState<CustomerRow | null>(null)
  const [editingCust, setEditingCust] = useState<CustomerRow | null>(null)
  const [modalError, setModalError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Forms
  const [newCustomer, setNewCustomer] = useState({
    custName: '',
    addressParts: { ...EMPTY_ADDRESS_PARTS },
    payTerms: 'COD' as 'COD' | '30D' | '45D',
  })

  const [editForm, setEditForm] = useState({
    custName: '',
    addressParts: { ...EMPTY_ADDRESS_PARTS },
    payTerms: 'COD' as 'COD' | '30D' | '45D',
  })

  // Sorting
  const [sortField, setSortField] = useState<SortField>('custno')
  const [sortAsc, setSortAsc] = useState(true)

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortAsc(!sortAsc)
    } else {
      setSortField(field)
      setSortAsc(true)
    }
  }

  const sortedCustomers = useMemo(() => {
    return [...customers].sort((a, b) => {
      let valA: string = ''
      let valB: string = ''

      if (sortField === 'custno') {
        valA = a.custno
        valB = b.custno
      } else if (sortField === 'custname') {
        valA = (a.custname || '').toLowerCase()
        valB = (b.custname || '').toLowerCase()
      } else if (sortField === 'address') {
        valA = (a.address || '').toLowerCase()
        valB = (b.address || '').toLowerCase()
      } else if (sortField === 'payterm') {
        valA = a.payterm || ''
        valB = b.payterm || ''
      } else if (sortField === 'status') {
        valA = a.is_deleted ? 'Inactive' : 'Active'
        valB = b.is_deleted ? 'Inactive' : 'Active'
      } else if (sortField === 'stamp') {
        valA = a.stamp || ''
        valB = b.stamp || ''
      }

      if (valA < valB) return sortAsc ? -1 : 1
      if (valA > valB) return sortAsc ? 1 : -1
      return 0
    })
  }, [customers, sortField, sortAsc])

  function handleFilter(e: React.FormEvent) {
    e.preventDefault()
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (isAdmin && status) params.set('status', status)
    router.push(`/dashboard/customer?${params.toString()}`)
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (isSubmitting) return
    const combinedAddress = formatAddressParts(newCustomer.addressParts)
    if (!combinedAddress) {
      setModalError('Please enter at least one address field.')
      return
    }
    setFeedback(null)
    setModalError(null)
    setIsSubmitting(true)
    try {
      const res = await createCustomerAction({
        custName: newCustomer.custName,
        address: combinedAddress,
        payTerms: newCustomer.payTerms,
      })
      if (res.success) {
        setFeedback({ type: 'ok', text: res.message! })
        setNewCustomer({ custName: '', addressParts: { ...EMPTY_ADDRESS_PARTS }, payTerms: 'COD' })
        setIsAddModalOpen(false)
        window.scrollTo({ top: 0, behavior: 'smooth' })
        router.refresh()
      } else {
        setModalError(res.error || JSON.stringify(res.errors))
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  function startEdit(c: CustomerRow) {
    setModalError(null)
    setEditingCust(c)
    setEditForm({
      custName: c.custname ?? '',
      addressParts: parseAddressParts(c.address),
      payTerms: (c.payterm as 'COD' | '30D' | '45D') || 'COD',
    })
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault()
    if (!editingCust || isSubmitting) return
    const combinedAddress = formatAddressParts(editForm.addressParts)
    if (!combinedAddress) {
      setModalError('Please enter at least one address field.')
      return
    }
    setFeedback(null)
    setModalError(null)
    setIsSubmitting(true)
    try {
      const res = await updateCustomerAction({
        custNo: editingCust.custno,
        custName: editForm.custName,
        address: combinedAddress,
        payTerms: editForm.payTerms,
      })
      if (res.success) {
        setFeedback({ type: 'ok', text: res.message! })
        setEditingCust(null)
        window.scrollTo({ top: 0, behavior: 'smooth' })
        router.refresh()
      } else {
        setModalError(res.error || JSON.stringify(res.errors))
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleConfirmDelete() {
    if (!deleteConfirmCust) return
    const custNo = deleteConfirmCust.custno
    setFeedback(null)
    setShowDetails(false)

    const res = await deleteCustomerAction({ custNo })
    setDeleteConfirmCust(null)

    if (res.success) {
      setFeedback({ type: 'ok', text: res.message! })
      router.refresh()
    } else {
      const errText = res.error || 'Delete failed'
      const details: string[] = []
      if (errText.toLowerCase().includes('sales') || errText.toLowerCase().includes('child') || errText.toLowerCase().includes('foreign')) {
        details.push('Active sales order records associated with this customer.')
        details.push('Active receivable open balances pending settlement.')
      }
      setFeedback({
        type: 'err',
        text: errText,
        details: details.length > 0 ? details : undefined,
      })
    }
  }

  async function handleRestore(custNo: string) {
    setFeedback(null)
    const res = await restoreCustomerAction({ custNo })
    setFeedback(
      res.success
        ? { type: 'ok', text: res.message! }
        : { type: 'err', text: res.error || 'Restore failed' }
    )
    if (res.success) {
      setCustomers((prev) =>
        status === 'Inactive'
          ? prev.filter((c) => c.custno !== custNo)
          : prev.map((c) => (c.custno === custNo ? { ...c, is_deleted: false } : c))
      )
      router.refresh()
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-lg p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary-green dark:text-leaf-green" />
            <h1 className="text-xl sm:text-2xl font-bold text-charcoal-text dark:text-dark-text tracking-tight">
              Customer Directory
            </h1>
          </div>
          <p className="text-xs text-muted-text dark:text-dark-muted mt-1">
            Role: <span className="font-mono font-semibold text-primary-green dark:text-leaf-green">{role}</span> • Total Registered: {total}
          </p>
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="px-4 py-2 bg-primary-green hover:bg-primary-hover text-white text-xs font-bold rounded-lg transition shadow-sm inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add Customer</span>
          </button>
        )}
      </div>

      {/* Feedback Alert with Read More details */}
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

      {/* Search & Status Filter Bar with Add Button Beside */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-dark-surface p-3.5 rounded-lg border border-gray-200 dark:border-dark-border shadow-card">
        <form onSubmit={handleFilter} className="flex flex-1 flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              placeholder="Search Cust No, Name, or Address..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
            />
          </div>

          {isAdmin && (
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'Active' | 'Inactive' | 'All')}
              className="p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active Only</option>
              <option value="Inactive">Inactive</option>
            </select>
          )}

          <button
            type="submit"
            className="px-4 py-1.5 bg-primary-green text-white text-xs font-semibold rounded hover:bg-primary-hover transition shadow-sm"
          >
            Filter
          </button>
        </form>

        {canAdd && (
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="px-3 py-1.5 bg-banana-gold text-charcoal-text text-xs font-bold rounded hover:bg-banana-hover transition shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Customer</span>
          </button>
        )}
      </div>

      {/* Customer Table with Clickable Sorting */}
      <div className="overflow-x-auto border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF7F0] dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border uppercase text-muted-text dark:text-dark-muted font-semibold tracking-wider select-none">
            <tr>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('custno')}>
                <div className="flex items-center gap-1.5">
                  <span>Cust No</span>
                  <SortChevron active={sortField === 'custno'} ascending={sortAsc} />
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('custname')}>
                <div className="flex items-center gap-1.5">
                  <span>Customer Name</span>
                  <SortChevron active={sortField === 'custname'} ascending={sortAsc} />
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('address')}>
                <div className="flex items-center gap-1.5">
                  <span>Address</span>
                  <SortChevron active={sortField === 'address'} ascending={sortAsc} />
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('payterm')}>
                <div className="flex items-center gap-1.5">
                  <span>Terms</span>
                  <SortChevron active={sortField === 'payterm'} ascending={sortAsc} />
                </div>
              </th>

              {canSeeStamp && (
                <>
                  <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('status')}>
                    <div className="flex items-center gap-1.5">
                      <span>Status</span>
                      <SortChevron active={sortField === 'status'} ascending={sortAsc} />
                    </div>
                  </th>
                  <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('stamp')}>
                    <div className="flex items-center gap-1.5">
                      <span>Audit Stamp</span>
                      <SortChevron active={sortField === 'stamp'} ascending={sortAsc} />
                    </div>
                  </th>
                </>
              )}

              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
            {sortedCustomers.length === 0 ? (
              <tr>
                <td colSpan={canSeeStamp ? 7 : 5} className="p-6 text-center text-gray-400">
                  No customer records found.
                </td>
              </tr>
            ) : (
              sortedCustomers.map((c) => {
                const isDeleted = c.is_deleted

                return (
                  <tr
                    key={c.custno}
                    className={`transition ${
                      isDeleted
                        ? 'bg-rose-50/40 dark:bg-rose-950/10 text-gray-500'
                        : 'hover:bg-gray-50/80 dark:hover:bg-dark-border/40'
                    }`}
                  >
                    <td className="p-3 font-mono font-bold text-charcoal-text dark:text-dark-text">
                      {c.custno}
                    </td>
                    <td className="p-3 font-semibold text-charcoal-text dark:text-dark-text">
                      {c.custname}
                    </td>
                    <td className="p-3">{c.address || '-'}</td>
                    <td className="p-3 font-mono font-semibold">
                      <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-dark-border text-gray-700 dark:text-gray-300">
                        {c.payterm || 'COD'}
                      </span>
                    </td>

                    {canSeeStamp && (
                      <>
                        <td className="p-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              c.is_deleted ? 'badge-inactive' : 'badge-active'
                            }`}
                          >
                            {c.is_deleted ? 'Inactive' : 'Active'}
                          </span>
                        </td>
                        <td className="p-3 font-mono text-[11px] text-muted-text dark:text-dark-muted max-w-[200px] truncate" title={c.stamp || ''}>
                          {c.stamp || '-'}
                        </td>
                      </>
                    )}

                    <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                      {canEdit && !isDeleted && (
                        <button
                          type="button"
                          onClick={() => startEdit(c)}
                          className="p-1.5 text-leaf-green hover:text-emerald-800 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded transition"
                          title="Edit Customer"
                          aria-label="Edit Customer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}

                      {canDel && !isDeleted && (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmCust(c)}
                          className="p-1.5 text-maroon hover:text-red-800 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition"
                          title="Soft Delete Customer"
                          aria-label="Delete Customer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      {isAdmin && isDeleted && (
                        <button
                          type="button"
                          onClick={() => handleRestore(c.custno)}
                          className="p-1.5 text-banana-gold hover:text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded transition"
                          title="Restore Customer"
                          aria-label="Restore Customer"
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

      {/* MODAL 1: Create Customer Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text flex items-center gap-2">
                <Plus className="w-5 h-5 text-primary-green" />
                <span>Add New Customer Record</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  setModalError(null)
                  setIsAddModalOpen(false)
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ModalErrorBanner error={modalError} />

            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Customer Full Name</label>
                <input
                  placeholder="e.g. Acme Corporation"
                  value={newCustomer.custName}
                  onChange={(e) => setNewCustomer({ ...newCustomer, custName: e.target.value })}
                  className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                  required
                />
              </div>

              <AddressFieldsGroup
                value={newCustomer.addressParts}
                onChange={(addressParts) => setNewCustomer({ ...newCustomer, addressParts })}
              />

              <div>
                <label className="block font-semibold mb-1">Payment Terms</label>
                <select
                  value={newCustomer.payTerms}
                  onChange={(e) => setNewCustomer({ ...newCustomer, payTerms: e.target.value as any })}
                  className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                >
                  <option value="COD">COD — Cash on Delivery</option>
                  <option value="30D">30D — Net 30 Days</option>
                  <option value="45D">45D — Net 45 Days</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 border rounded-lg font-semibold hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-primary-green hover:bg-primary-hover text-white rounded-lg font-bold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Creating...' : 'Create Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Edit Customer Modal */}
      {editingCust && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text flex items-center gap-2">
                <Pencil className="w-5 h-5 text-leaf-green" />
                <span>Edit Customer: {editingCust.custno}</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  setModalError(null)
                  setEditingCust(null)
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ModalErrorBanner error={modalError} />

            <form onSubmit={handleUpdate} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Customer Full Name</label>
                <input
                  value={editForm.custName}
                  onChange={(e) => setEditForm({ ...editForm, custName: e.target.value })}
                  className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                  required
                />
              </div>

              <AddressFieldsGroup
                value={editForm.addressParts}
                onChange={(addressParts) => setEditForm({ ...editForm, addressParts })}
              />

              <div>
                <label className="block font-semibold mb-1">Payment Terms</label>
                <select
                  value={editForm.payTerms}
                  onChange={(e) => setEditForm({ ...editForm, payTerms: e.target.value as any })}
                  className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                >
                  <option value="COD">COD — Cash on Delivery</option>
                  <option value="30D">30D — Net 30 Days</option>
                  <option value="45D">45D — Net 45 Days</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setEditingCust(null)}
                  className="px-4 py-2 border rounded-lg font-semibold hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-primary-green hover:bg-primary-hover text-white rounded-lg font-bold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Dedicated Soft Delete Confirmation Modal */}
      {deleteConfirmCust && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/40 text-maroon flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6 text-maroon" />
            </div>

            <div className="text-center space-y-1">
              <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text">
                Confirm Customer Soft Deletion
              </h2>
              <p className="text-xs text-muted-text dark:text-dark-muted">
                Are you sure you want to soft delete customer{' '}
                <strong className="font-mono text-charcoal-text dark:text-dark-text">
                  {deleteConfirmCust.custno}
                </strong>{' '}
                ({deleteConfirmCust.custname})?
              </p>
            </div>

            <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-maroon/20 rounded-lg text-xs text-maroon leading-relaxed">
              In accordance with System Instructions §3: Soft delete will set status to INACTIVE. Refused if active sales order records exist.
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmCust(null)}
                className="px-4 py-2 border rounded-lg text-xs font-semibold hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-maroon hover:bg-red-800 text-white rounded-lg text-xs font-bold shadow-sm"
              >
                Yes, Soft Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
