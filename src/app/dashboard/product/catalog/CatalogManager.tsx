'use client'

import { useState, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  createProductAction,
  updateProductAction,
  deleteProductAction,
  restoreProductAction,
  getProductPriceHistoryAction,
  addPriceAction,
} from '@/lib/actions/prod.actions'
import {
  Package,
  Plus,
  Search,
  Tag,
  Pencil,
  Trash2,
  RotateCcw,
  X,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Calendar,
} from 'lucide-react'
import { SortChevron } from '@/components/SortChevron'
import ModalErrorBanner from '@/components/ModalErrorBanner'

type ProductUnit = 'pc' | 'ea' | 'mtr' | 'pkg' | 'ltr'
const UNITS: ProductUnit[] = ['pc', 'ea', 'mtr', 'pkg', 'ltr']

interface ProductRowWithPrice {
  prodcode: string
  description: string | null
  unit: string | null
  is_deleted: boolean | null
  stamp: string | null
  currentPrice: number | null
  priceEffDate?: string | null
}

interface Props {
  initialProducts: ProductRowWithPrice[]
  total: number
  role: string
  rights: string[]
  initialQuery: string
  initialStatus: 'Active' | 'Inactive' | 'All'
}

type SortField = 'prodcode' | 'description' | 'unit' | 'currentPrice' | 'status' | 'stamp'

export default function CatalogManager({
  initialProducts,
  total,
  role,
  rights,
  initialQuery,
  initialStatus,
}: Props) {
  const router = useRouter()
  const isAdmin = role === 'admin' || role === 'superadmin'
  const canSeeStamp = isAdmin
  const canAdd = isAdmin || rights.includes('PROD_ADD')
  const canEdit = isAdmin || rights.includes('PROD_EDIT')
  const canDel = isAdmin || rights.includes('PROD_DEL')
  const canAddPrice = isAdmin || rights.includes('PRICE_ADD')

  const [products, setProducts] = useState(initialProducts)
  useEffect(() => {
    setProducts(initialProducts)
  }, [initialProducts])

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
  const [deleteConfirmProd, setDeleteConfirmProd] = useState<ProductRowWithPrice | null>(null)
  const [editingProd, setEditingProd] = useState<ProductRowWithPrice | null>(null)
  const [modalError, setModalError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [pricingModalProduct, setPricingModalProduct] = useState<ProductRowWithPrice | null>(null)
  const [pricingHistory, setPricingHistory] = useState<any[]>([])
  const [pricingLoading, setPricingLoading] = useState(false)
  const [newPriceForm, setNewPriceForm] = useState({
    effDate: new Date().toISOString().split('T')[0],
    unitPrice: '',
  })
  const [priceFeedback, setPriceFeedback] = useState<string | null>(null)

  // Forms
  const todayStr = new Date().toISOString().split('T')[0]
  const [newProd, setNewProd] = useState({
    prefix: '',
    description: '',
    unit: 'pc' as ProductUnit,
    initPrice: '',
    effDate: todayStr,
  })

  const previewProdCode = useMemo(() => {
    const cleanPrefix = newProd.prefix.trim().toUpperCase()
    if (!/^[A-Z]{2,3}$/.test(cleanPrefix)) return ''
    let maxNum = -1
    let maxWidth = 3
    for (const p of initialProducts) {
      const code = (p.prodcode ?? '').toUpperCase()
      if (!code.startsWith(cleanPrefix)) continue
      const suffix = code.slice(cleanPrefix.length)
      if (/^\d+$/.test(suffix)) {
        const parsed = parseInt(suffix, 10)
        if (parsed > maxNum) maxNum = parsed
        if (suffix.length > maxWidth) maxWidth = suffix.length
      }
    }
    const nextNum = maxNum < 0 ? 0 : maxNum + 1
    const allowedWidth = Math.min(maxWidth, Math.max(3, 6 - cleanPrefix.length))
    return `${cleanPrefix}${String(nextNum).padStart(allowedWidth, '0')}`
  }, [newProd.prefix, initialProducts])

  const [editForm, setEditForm] = useState({
    description: '',
    unit: 'pc' as ProductUnit,
  })

  // Sorting
  const [sortField, setSortField] = useState<SortField>('prodcode')
  const [sortAsc, setSortAsc] = useState(true)

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortAsc(!sortAsc)
    } else {
      setSortField(field)
      setSortAsc(true)
    }
  }

  const sortedProducts = useMemo(() => {
    return [...products].sort((a, b) => {
      let valA: string | number = ''
      let valB: string | number = ''

      if (sortField === 'prodcode') {
        valA = a.prodcode
        valB = b.prodcode
      } else if (sortField === 'description') {
        valA = (a.description || '').toLowerCase()
        valB = (b.description || '').toLowerCase()
      } else if (sortField === 'unit') {
        valA = a.unit || ''
        valB = b.unit || ''
      } else if (sortField === 'currentPrice') {
        valA = a.currentPrice ?? -1
        valB = b.currentPrice ?? -1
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
  }, [products, sortField, sortAsc])

  function handleFilter(e: React.FormEvent) {
    e.preventDefault()
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (isAdmin && status) params.set('status', status)
    router.push(`/dashboard/product/catalog?${params.toString()}`)
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (isSubmitting) return
    setFeedback(null)
    setModalError(null)
    setIsSubmitting(true)
    try {
      const parsedInitPrice =
        canAddPrice && newProd.initPrice.trim() !== ''
          ? Number(newProd.initPrice)
          : undefined
      const res = await createProductAction({
        prefix: newProd.prefix,
        description: newProd.description,
        unit: newProd.unit,
        initPrice: parsedInitPrice,
        effDate: parsedInitPrice !== undefined ? newProd.effDate : undefined,
      })
      if (res.success) {
        setFeedback({ type: 'ok', text: res.message! })
        setNewProd({ prefix: '', description: '', unit: 'pc', initPrice: '', effDate: todayStr })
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

  function startEdit(p: ProductRowWithPrice) {
    setModalError(null)
    setEditingProd(p)
    setEditForm({
      description: p.description ?? '',
      unit: (p.unit as ProductUnit) || 'pc',
    })
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault()
    if (!editingProd || isSubmitting) return
    setFeedback(null)
    setModalError(null)
    setIsSubmitting(true)
    try {
      const res = await updateProductAction({ prodCode: editingProd.prodcode, ...editForm })
      if (res.success) {
        setFeedback({ type: 'ok', text: res.message! })
        setEditingProd(null)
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
    if (!deleteConfirmProd) return
    const prodCode = deleteConfirmProd.prodcode
    setFeedback(null)
    setShowDetails(false)

    const res = await deleteProductAction({ prodCode })
    setDeleteConfirmProd(null)

    if (res.success) {
      setFeedback({ type: 'ok', text: res.message! })
      router.refresh()
    } else {
      const errText = res.error || 'Delete failed'
      const details: string[] = []
      if (errText.toLowerCase().includes('sales') || errText.toLowerCase().includes('price') || errText.toLowerCase().includes('foreign')) {
        details.push('Active price history records registered for this SKU.')
        details.push('Active sales order line items referencing this product.')
      }
      setFeedback({
        type: 'err',
        text: errText,
        details: details.length > 0 ? details : undefined,
      })
    }
  }

  async function handleRestore(prodCode: string) {
    setFeedback(null)
    const res = await restoreProductAction({ prodCode })
    setFeedback(
      res.success
        ? { type: 'ok', text: res.message! }
        : { type: 'err', text: res.error || 'Restore failed' }
    )
    if (res.success) {
      setProducts((prev) =>
        status === 'Inactive'
          ? prev.filter((p) => p.prodcode !== prodCode)
          : prev.map((p) => (p.prodcode === prodCode ? { ...p, is_deleted: false } : p))
      )
      router.refresh()
    }
  }

  // Open Pricing Modal
  async function openPricingModal(p: ProductRowWithPrice) {
    setPricingModalProduct(p)
    setPricingLoading(true)
    setPriceFeedback(null)
    const res = await getProductPriceHistoryAction(p.prodcode)
    setPricingLoading(false)
    if (res.success && res.prices) {
      setPricingHistory(res.prices)
    } else {
      setPricingHistory([])
    }
  }

  async function handleAddPrice(e: React.FormEvent) {
    e.preventDefault()
    if (!pricingModalProduct) return
    setPriceFeedback(null)

    const numPrice = parseFloat(newPriceForm.unitPrice)
    if (isNaN(numPrice) || numPrice <= 0) {
      setPriceFeedback('Error: Unit price must be a positive decimal number.')
      return
    }

    const res = await addPriceAction({
      prodCode: pricingModalProduct.prodcode,
      effDate: newPriceForm.effDate,
      unitPrice: numPrice,
    })

    if (res.success) {
      setPriceFeedback('Effective price successfully recorded.')
      setNewPriceForm({
        effDate: new Date().toISOString().split('T')[0],
        unitPrice: '',
      })
      // Refresh modal price history
      const ref = await getProductPriceHistoryAction(pricingModalProduct.prodcode)
      if (ref.success && ref.prices) setPricingHistory(ref.prices)
      router.refresh()
    } else {
      setPriceFeedback(`Error: ${res.error || 'Failed to add price'}`)
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-lg p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-primary-green dark:text-leaf-green" />
            <h1 className="text-xl sm:text-2xl font-bold text-charcoal-text dark:text-dark-text tracking-tight">
              Product Master Catalog
            </h1>
          </div>
          <p className="text-xs text-muted-text dark:text-dark-muted mt-1">
            Role: <span className="font-mono font-semibold text-primary-green dark:text-leaf-green">{role}</span> • Total SKUs: {total}
          </p>
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="px-4 py-2 bg-primary-green hover:bg-primary-hover text-white text-xs font-bold rounded-lg transition shadow-sm inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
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

      {/* Search & Filter Bar with Add Button Beside */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-dark-surface p-3.5 rounded-lg border border-gray-200 dark:border-dark-border shadow-card">
        <form onSubmit={handleFilter} className="flex flex-1 flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              placeholder="Search Product Code or Description..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
            />
          </div>

          {isAdmin && (
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as any)}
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
            <span>Add Product</span>
          </button>
        )}
      </div>

      {/* Product Table with Clickable Column Sorting */}
      <div className="overflow-x-auto border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF7F0] dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border uppercase text-muted-text dark:text-dark-muted font-semibold tracking-wider select-none">
            <tr>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('prodcode')}>
                <div className="flex items-center gap-1.5">
                  <span>Product Code</span>
                  <SortChevron active={sortField === 'prodcode'} ascending={sortAsc} />
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('description')}>
                <div className="flex items-center gap-1.5">
                  <span>Description</span>
                  <SortChevron active={sortField === 'description'} ascending={sortAsc} />
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('unit')}>
                <div className="flex items-center gap-1.5">
                  <span>Unit</span>
                  <SortChevron active={sortField === 'unit'} ascending={sortAsc} />
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('currentPrice')}>
                <div className="flex items-center gap-1.5">
                  <span>Current Price</span>
                  <SortChevron active={sortField === 'currentPrice'} ascending={sortAsc} />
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
            {sortedProducts.length === 0 ? (
              <tr>
                <td colSpan={canSeeStamp ? 7 : 5} className="p-6 text-center text-gray-400">
                  No products found.
                </td>
              </tr>
            ) : (
              sortedProducts.map((p) => {
                const isDeleted = p.is_deleted

                return (
                  <tr
                    key={p.prodcode}
                    className={`transition ${
                      isDeleted
                        ? 'bg-rose-50/40 dark:bg-rose-950/10 text-gray-500'
                        : 'hover:bg-gray-50/80 dark:hover:bg-dark-border/40'
                    }`}
                  >
                    <td className="p-3 font-mono font-bold text-primary-green dark:text-leaf-green">
                      {p.prodcode}
                    </td>
                    <td className="p-3 font-semibold text-charcoal-text dark:text-dark-text">
                      {p.description}
                    </td>
                    <td className="p-3 font-mono">
                      <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-dark-border text-gray-700 dark:text-gray-300">
                        {p.unit}
                      </span>
                    </td>
                    <td className="p-3 font-mono font-semibold">
                      {p.currentPrice !== null ? (
                        <div>
                          <span className="text-primary-green dark:text-leaf-green">
                            ${p.currentPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </span>
                          {p.priceEffDate && (
                            <span className="block text-[10px] text-muted-text font-normal">
                              eff. {p.priceEffDate}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-amber-600 dark:text-amber-400 font-normal">
                          No price set
                        </span>
                      )}
                    </td>

                    {canSeeStamp && (
                      <>
                        <td className="p-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              p.is_deleted ? 'badge-inactive' : 'badge-active'
                            }`}
                          >
                            {p.is_deleted ? 'Inactive' : 'Active'}
                          </span>
                        </td>
                        <td className="p-3 font-mono text-[11px] text-muted-text dark:text-dark-muted max-w-[200px] truncate" title={p.stamp || ''}>
                          {p.stamp || '-'}
                        </td>
                      </>
                    )}

                    <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                      {/* Price History Modal Button */}
                      <button
                        type="button"
                        onClick={() => openPricingModal(p)}
                        className="p-1.5 text-primary-green hover:text-emerald-800 dark:text-leaf-green hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded transition"
                        title="View & Add Effective Prices"
                        aria-label="View Product Pricing"
                      >
                        <Tag className="w-4 h-4" />
                      </button>

                      {/* Edit Product */}
                      {canEdit && !isDeleted && (
                        <button
                          type="button"
                          onClick={() => startEdit(p)}
                          className="p-1.5 text-leaf-green hover:text-emerald-800 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded transition"
                          title="Edit Product Details"
                          aria-label="Edit Product"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}

                      {/* Soft Delete Product */}
                      {canDel && !isDeleted && (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmProd(p)}
                          className="p-1.5 text-maroon hover:text-red-800 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition"
                          title="Soft Delete Product"
                          aria-label="Delete Product"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      {/* Restore Product */}
                      {isAdmin && isDeleted && (
                        <button
                          type="button"
                          onClick={() => handleRestore(p.prodcode)}
                          className="p-1.5 text-banana-gold hover:text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded transition"
                          title="Restore Product"
                          aria-label="Restore Product"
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

      {/* MODAL 1: Create Product Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text flex items-center gap-2">
                <Plus className="w-5 h-5 text-primary-green" />
                <span>Add New Catalog Product</span>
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
                <label className="block font-semibold mb-1">
                  Product Prefix (2–3 Letters) <span className="text-maroon">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    placeholder="e.g. AD, HW, PR"
                    value={newProd.prefix}
                    maxLength={3}
                    pattern="[A-Za-z]{2,3}"
                    title="Enter 2 to 3 letters (e.g. AD, HW, PR)"
                    onChange={(e) =>
                      setNewProd({
                        ...newProd,
                        prefix: e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3),
                      })
                    }
                    className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg font-mono uppercase"
                    required
                  />
                  {previewProdCode && (
                    <span className="shrink-0 px-2.5 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-leaf-green/30 text-primary-green dark:text-leaf-green font-mono font-bold">
                      Next: {previewProdCode}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-muted-text mt-1">
                  Starts at <span className="font-mono">000</span> for a new prefix, or increments from the last existing suffix.
                </p>
              </div>

              <div>
                <label className="block font-semibold mb-1">Product Description</label>
                <input
                  placeholder="e.g. Ergonomic Office Chair"
                  value={newProd.description}
                  onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
                  className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Unit of Measure</label>
                <select
                  value={newProd.unit}
                  onChange={(e) => setNewProd({ ...newProd, unit: e.target.value as ProductUnit })}
                  className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg font-mono"
                >
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              {canAddPrice ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">
                      Initial Price (₱) <span className="text-maroon">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="0.00"
                      value={newProd.initPrice}
                      onChange={(e) => setNewProd({ ...newProd, initPrice: e.target.value })}
                      className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">
                      Effective Date <span className="text-maroon">*</span>
                    </label>
                    <input
                      type="date"
                      value={newProd.effDate}
                      onChange={(e) => setNewProd({ ...newProd, effDate: e.target.value })}
                      className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg font-mono"
                      required
                    />
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-muted-text bg-gray-50 dark:bg-dark-bg p-2 rounded border">
                  Initial price requires <span className="font-mono font-semibold">PRICE_ADD</span> permission and can be added later in Pricing.
                </p>
              )}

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
                  {isSubmitting ? 'Creating...' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Edit Product Modal */}
      {editingProd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text flex items-center gap-2">
                <Pencil className="w-5 h-5 text-leaf-green" />
                <span>Edit Product: {editingProd.prodcode}</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  setModalError(null)
                  setEditingProd(null)
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ModalErrorBanner error={modalError} />

            <form onSubmit={handleUpdate} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Description</label>
                <input
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Unit of Measure</label>
                <select
                  value={editForm.unit}
                  onChange={(e) => setEditForm({ ...editForm, unit: e.target.value as ProductUnit })}
                  className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg font-mono"
                >
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setEditingProd(null)}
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
      {deleteConfirmProd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/40 text-maroon flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6 text-maroon" />
            </div>

            <div className="text-center space-y-1">
              <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text">
                Confirm Product Soft Deletion
              </h2>
              <p className="text-xs text-muted-text dark:text-dark-muted">
                Are you sure you want to soft delete product{' '}
                <strong className="font-mono text-charcoal-text dark:text-dark-text">
                  {deleteConfirmProd.prodcode}
                </strong>{' '}
                ({deleteConfirmProd.description})?
              </p>
            </div>

            <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-maroon/20 rounded-lg text-xs text-maroon leading-relaxed">
              In accordance with System Instructions §3: Soft delete will set status to INACTIVE. Refused if active price history or sales order line items exist.
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmProd(null)}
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

      {/* MODAL 4: Product Pricing Modal */}
      {pricingModalProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-gray-200 dark:border-dark-border flex items-center justify-between bg-[#FAF7F0] dark:bg-dark-bg">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-primary-green" />
                <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text">
                  Price History: {pricingModalProduct.description}
                </h2>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-gray-200 dark:bg-dark-border font-bold">
                  {pricingModalProduct.prodcode}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPricingModalProduct(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
              {priceFeedback && (
                <div
                  className={`p-3 rounded text-xs border ${
                    priceFeedback.startsWith('Error')
                      ? 'bg-red-50 border-maroon text-maroon'
                      : 'bg-emerald-50 border-leaf-green text-primary-green'
                  }`}
                >
                  {priceFeedback}
                </div>
              )}

              {/* Current Active Price Highlight Card */}
              {(() => {
                const currentActive = pricingHistory.find((ph) => ph.isCurrentActive)
                return currentActive ? (
                  <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-leaf-green/40 rounded-xl flex items-center justify-between shadow-xs">
                    <div>
                      <span className="text-[11px] font-bold text-primary-green dark:text-leaf-green uppercase tracking-wider block">
                        ★ Current Active Price (In Force)
                      </span>
                      <div className="text-xl font-mono font-extrabold text-primary-green dark:text-leaf-green mt-0.5">
                        ${Number(currentActive.unitprice).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </div>
                      <span className="text-[11px] text-muted-text dark:text-dark-muted">
                        Effective Date: <strong>{currentActive.effdate}</strong>
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-leaf-green text-white shadow-xs">
                        Active In Force
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 bg-amber-50 dark:bg-amber-950/30 border border-banana-gold rounded-xl text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>No active price currently in force for this product. Use the form below to set the initial price.</span>
                  </div>
                )
              })()}

              {/* Add New Effective Price Form */}
              {canAddPrice && (
                <form
                  onSubmit={handleAddPrice}
                  className="p-3.5 border border-gray-200 dark:border-dark-border rounded-lg bg-gray-50/70 dark:bg-dark-bg space-y-2 text-xs"
                >
                  <span className="font-bold text-primary-green block">
                    Attach New Effective Price (Update Rate)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] text-muted-text mb-0.5">Effective Date</label>
                      <input
                        type="date"
                        value={newPriceForm.effDate}
                        onChange={(e) =>
                          setNewPriceForm({ ...newPriceForm, effDate: e.target.value })
                        }
                        className="w-full p-1.5 border rounded bg-white dark:bg-dark-surface"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-muted-text mb-0.5">Unit Price ($)</label>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={newPriceForm.unitPrice}
                        onChange={(e) =>
                          setNewPriceForm({ ...newPriceForm, unitPrice: e.target.value })
                        }
                        className="w-full p-1.5 border rounded bg-white dark:bg-dark-surface font-mono"
                        required
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="submit"
                        className="w-full py-1.5 bg-primary-green hover:bg-primary-hover text-white rounded font-bold transition shadow-sm"
                      >
                        Set Price
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Historical Price List */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-charcoal-text dark:text-dark-text block">
                  Historical Audit Trail (Append-Only)
                </span>
                {pricingLoading ? (
                  <div className="p-4 text-center text-xs text-muted-text">Loading price entries...</div>
                ) : pricingHistory.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-text">
                    No price records found for this product.
                  </div>
                ) : (
                  <div className="border rounded-lg overflow-hidden divide-y divide-gray-200 dark:divide-dark-border">
                    {pricingHistory.map((ph, idx) => (
                      <div
                        key={idx}
                        className={`p-3 text-xs flex items-center justify-between ${
                          ph.isCurrentActive
                            ? 'bg-emerald-50/50 dark:bg-emerald-950/25 border-l-4 border-l-primary-green'
                            : ph.is_deleted
                            ? 'bg-red-50/40 text-gray-400'
                            : 'bg-white dark:bg-dark-surface'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="font-mono font-bold text-sm text-primary-green dark:text-leaf-green">
                            ${Number(ph.unitprice).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </div>
                          <div className="text-[11px] text-muted-text flex items-center gap-2">
                            <span>Effective: <strong>{ph.effdate}</strong></span>
                            {ph.stamp && <span>• Stamp: {ph.stamp}</span>}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {ph.isCurrentActive ? (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-primary-green dark:text-leaf-green border border-leaf-green/40 shadow-xs">
                              ★ Current Active
                            </span>
                          ) : ph.isFutureScheduled ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-300/40">
                              ⏳ Future Scheduled
                            </span>
                          ) : ph.is_deleted ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 dark:bg-rose-950/50 text-maroon dark:text-rose-300">
                              Inactive (Void)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 dark:bg-dark-border text-muted-text dark:text-dark-muted">
                              Past Rate
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg flex justify-end">
              <button
                type="button"
                onClick={() => setPricingModalProduct(null)}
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
