'use client'

import { useState, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useFeedbackToast } from '@/components/ui/ToastProvider'
import {
  addPriceAction,
  updatePriceAction,
  deletePriceAction,
  restorePriceAction,
  getPriceAsOfDateAction,
} from '@/lib/actions/prod.actions'
import { Tag, Plus, Search, Calendar, DollarSign, ArrowLeft } from 'lucide-react'
import { SortChevron } from '@/components/SortChevron'

type SortField = 'prodcode' | 'effdate' | 'unitprice' | 'rateStatus' | 'stamp'

interface Props {
  initialPrices: any[]
  total: number
  products: { prodcode: string; description: string | null; unit: string | null }[]
  role: string
  rights: string[]
  initialProdCode: string
  initialStatus: 'Active' | 'Inactive' | 'All'
}

export default function PricingManager({
  initialPrices,
  total,
  products,
  role,
  rights,
  initialProdCode,
  initialStatus,
}: Props) {
  const router = useRouter()
  const isAdmin = role === 'admin' || role === 'superadmin'
  const canSeeStamp = isAdmin
  const canAdd = isAdmin || rights.includes('PRICE_ADD')
  const canEdit = isAdmin || rights.includes('PRICE_EDIT')
  const canDel = isAdmin || rights.includes('PRICE_DEL')

  const [prices, setPrices] = useState(initialPrices)
  useEffect(() => {
    setPrices(initialPrices)
  }, [initialPrices])

  const [filterProdCode, setFilterProdCode] = useState(initialProdCode)
  const [status, setStatus] = useState<'Active' | 'Inactive' | 'All'>(initialStatus)
  const [, setFeedback] = useFeedbackToast()

  const initialDefaultProd = initialProdCode || products[0]?.prodcode || ''
  const getLatestPriceStr = (code: string) => {
    const latest = initialPrices
      .filter((p) => p.prodcode === code && !p.is_deleted)
      .sort((a, b) => (b.effdate || '').localeCompare(a.effdate || ''))[0]
    return latest ? String(Number(latest.unitprice).toFixed(2)) : ''
  }

  const [newPrice, setNewPrice] = useState({
    prodCode: initialDefaultProd,
    effDate: new Date().toISOString().split('T')[0],
    unitPrice: getLatestPriceStr(initialDefaultProd),
  })

  const recentPricesForSelected = useMemo(() => {
    return initialPrices
      .filter((p) => p.prodcode === newPrice.prodCode && !p.is_deleted)
      .sort((a, b) => (b.effdate || '').localeCompare(a.effdate || ''))
      .slice(0, 3)
  }, [initialPrices, newPrice.prodCode])

  function adjustNewPricePercent(pct: number) {
    const base = parseFloat(newPrice.unitPrice) || Number(recentPricesForSelected[0]?.unitprice ?? 0)
    if (!base || base <= 0) return
    const next = Math.max(0.01, Math.round(base * (1 + pct / 100) * 100) / 100)
    setNewPrice((prev) => ({ ...prev, unitPrice: next.toFixed(2) }))
  }

  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [editUnitPrice, setEditUnitPrice] = useState('')

  // Lookup as-of form
  const [lookupForm, setLookupForm] = useState({
    prodCode: initialProdCode || products[0]?.prodcode || '',
    asOfDate: new Date().toISOString().split('T')[0],
  })
  const [lookupResult, setLookupResult] = useState<string | null>(null)

  const [sortField, setSortField] = useState<SortField>('effdate')
  const [sortAsc, setSortAsc] = useState(false)

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortAsc(!sortAsc)
    } else {
      setSortField(field)
      setSortAsc(true)
    }
  }

  const sortedPrices = useMemo(() => {
    return [...prices].sort((a, b) => {
      let valA: string | number = ''
      let valB: string | number = ''
      if (sortField === 'prodcode') {
        valA = `${a.prodcode} ${a.product?.description ?? ''}`.toLowerCase()
        valB = `${b.prodcode} ${b.product?.description ?? ''}`.toLowerCase()
      } else if (sortField === 'effdate') {
        valA = a.effdate || ''
        valB = b.effdate || ''
      } else if (sortField === 'unitprice') {
        valA = Number(a.unitprice ?? 0)
        valB = Number(b.unitprice ?? 0)
      } else if (sortField === 'rateStatus') {
        valA = a.isCurrentActive ? 0 : a.isFutureScheduled ? 1 : a.is_deleted ? 3 : 2
        valB = b.isCurrentActive ? 0 : b.isFutureScheduled ? 1 : b.is_deleted ? 3 : 2
      } else if (sortField === 'stamp') {
        valA = a.stamp || ''
        valB = b.stamp || ''
      }
      if (valA < valB) return sortAsc ? -1 : 1
      if (valA > valB) return sortAsc ? 1 : -1
      return 0
    })
  }, [prices, sortField, sortAsc])

  function handleFilter(e: React.FormEvent) {
    e.preventDefault()
    const params = new URLSearchParams()
    if (filterProdCode) params.set('prodCode', filterProdCode)
    if (isAdmin && status) params.set('status', status)
    router.push(`/dashboard/product/pricing?${params.toString()}`)
  }

  async function handleAddPrice(e: React.FormEvent) {
    e.preventDefault()
    setFeedback(null)
    const priceNum = parseFloat(newPrice.unitPrice)
    if (isNaN(priceNum) || priceNum <= 0) {
      setFeedback({ type: 'err', text: 'Unit price must be a positive decimal.' })
      return
    }

    const res = await addPriceAction({
      prodCode: newPrice.prodCode,
      effDate: newPrice.effDate,
      unitPrice: priceNum,
    })

    if (res.success) {
      setFeedback({ type: 'ok', text: res.message! })
      setNewPrice({ ...newPrice, unitPrice: '' })
      router.refresh()
    } else {
      setFeedback({ type: 'err', text: res.error || JSON.stringify(res.errors) })
    }
  }

  async function handleUpdatePrice(prodCode: string, effDate: string) {
    setFeedback(null)
    const priceNum = parseFloat(editUnitPrice)
    if (isNaN(priceNum) || priceNum <= 0) {
      setFeedback({ type: 'err', text: 'Unit price must be a positive decimal.' })
      return
    }

    const res = await updatePriceAction({
      prodCode,
      effDate,
      unitPrice: priceNum,
    })

    if (res.success) {
      setFeedback({ type: 'ok', text: res.message! })
      setEditingKey(null)
      router.refresh()
    } else {
      setFeedback({ type: 'err', text: res.error || JSON.stringify(res.errors) })
    }
  }

  async function handleDeletePrice(prodCode: string, effDate: string) {
    if (!confirm(`Are you sure you want to deactivate price record for ${prodCode} on ${effDate}?`))
      return
    setFeedback(null)
    const res = await deletePriceAction({ prodCode, effDate })
    setFeedback(res.success ? { type: 'ok', text: res.message! } : { type: 'err', text: res.error! })
    if (res.success) router.refresh()
  }

  async function handleRestorePrice(prodCode: string, effDate: string) {
    setFeedback(null)
    const res = await restorePriceAction({ prodCode, effDate })
    setFeedback(res.success ? { type: 'ok', text: res.message! } : { type: 'err', text: res.error! })
    if (res.success) {
      setPrices((prev) =>
        status === 'Inactive'
          ? prev.filter((p) => !(p.prodcode === prodCode && p.effdate === effDate))
          : prev.map((p) =>
              p.prodcode === prodCode && p.effdate === effDate ? { ...p, is_deleted: false } : p
            )
      )
      router.refresh()
    }
  }

  async function handleLookupAsOf(e: React.FormEvent) {
    e.preventDefault()
    setLookupResult('Querying effective price function...')
    const res = await getPriceAsOfDateAction(lookupForm)
    if (res.success && 'unitPrice' in res) {
      setLookupResult(
        res.unitPrice !== null && res.unitPrice !== undefined
          ? `Effective Price for ${lookupForm.prodCode} as of ${lookupForm.asOfDate}: $${res.unitPrice.toFixed(
              2
            )}`
          : `No effective price found for ${lookupForm.prodCode} on or before ${lookupForm.asOfDate}.`
      )
    } else {
      setLookupResult(`Error: ${res.error || 'Lookup failed'}`)
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-lg p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Tag className="w-5 h-5 text-primary-green dark:text-leaf-green" />
            <h1 className="text-xl sm:text-2xl font-bold text-charcoal-text dark:text-dark-text tracking-tight">
              Product Price History
            </h1>
          </div>
          <p className="text-xs text-muted-text dark:text-dark-muted mt-1">
            Role: <span className="font-mono font-semibold text-primary-green dark:text-leaf-green">{role}</span> • Total Historical Entries: {total}
          </p>
        </div>
        <Link
          href="/dashboard/product/catalog"
          className="px-3.5 py-2 border border-gray-300 dark:border-dark-border rounded-md text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-border transition flex items-center gap-1.5 self-start sm:self-center"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Product Catalog</span>
        </Link>
      </div>

      {/* Filter */}
      <form
        onSubmit={handleFilter}
        className="flex flex-wrap gap-2 items-center bg-white dark:bg-dark-surface p-3.5 rounded-lg border border-gray-200 dark:border-dark-border shadow-card"
      >
        <select
          value={filterProdCode}
          onChange={(e) => {
            const val = e.target.value
            setFilterProdCode(val)
            if (val) {
              setNewPrice((prev) => ({ ...prev, prodCode: val }))
              setLookupForm((prev) => ({ ...prev, prodCode: val }))
            }
          }}
          className="p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text min-w-[200px]"
        >
          <option value="">All Products</option>
          {products.map((p) => (
            <option key={p.prodcode} value={p.prodcode}>
              {p.prodcode} - {p.description}
            </option>
          ))}
        </select>

        {isAdmin && (
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as 'Active' | 'Inactive' | 'All')}
            className="p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active Only</option>
            <option value="Inactive">Inactive (Soft-Deleted)</option>
          </select>
        )}

        <button
          type="submit"
          className="px-4 py-1.5 bg-primary-green text-white text-xs font-semibold rounded hover:bg-primary-hover transition shadow-sm"
        >
          Filter History
        </button>
      </form>

      {/* Operational Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Add Price Entry */}
        {canAdd && (
          <form
            onSubmit={handleAddPrice}
            className="p-4 border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card space-y-3"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-primary-green dark:text-leaf-green">
              <Plus className="w-4 h-4" />
              <span>Record New Effective Price</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={newPrice.prodCode}
                onChange={(e) => {
                  const code = e.target.value
                  setNewPrice((prev) => ({
                    ...prev,
                    prodCode: code,
                    unitPrice: getLatestPriceStr(code),
                  }))
                }}
                className="p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
                required
              >
                {products.map((p) => (
                  <option key={p.prodcode} value={p.prodcode}>
                    {p.prodcode}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={newPrice.effDate}
                onChange={(e) => setNewPrice({ ...newPrice, effDate: e.target.value })}
                className="p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
                required
              />
              <input
                type="number"
                step="0.01"
                placeholder="Unit Price ($)"
                value={newPrice.unitPrice}
                onChange={(e) => setNewPrice({ ...newPrice, unitPrice: e.target.value })}
                className="p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
                required
              />
            </div>
            {/* History-assisted +/- % adjuster and previous 3 prices */}
            {recentPricesForSelected.length > 0 && (
              <div className="space-y-1.5 pt-1 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-muted-text dark:text-dark-muted font-semibold">Adjust:</span>
                  {[-10, -5, 5, 10].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => adjustNewPricePercent(pct)}
                      className="px-2 py-0.5 rounded border border-gray-300 dark:border-dark-border hover:border-primary-green bg-[#FAF7F0] dark:bg-dark-bg font-mono font-semibold transition"
                    >
                      {pct > 0 ? `+${pct}%` : `${pct}%`}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-muted-text dark:text-dark-muted font-semibold">Previous 3:</span>
                  {recentPricesForSelected.map((rp) => (
                    <button
                      key={`${rp.prodcode}-${rp.effdate}`}
                      type="button"
                      onClick={() =>
                        setNewPrice((prev) => ({
                          ...prev,
                          unitPrice: Number(rp.unitprice).toFixed(2),
                        }))
                      }
                      className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/30 border border-leaf-green/30 font-mono text-primary-green dark:text-leaf-green hover:bg-emerald-100 transition"
                    >
                      {rp.effdate}: ${Number(rp.unitprice).toFixed(2)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(() => {
              const isDup =
                Boolean(newPrice.prodCode && newPrice.effDate) &&
                initialPrices.some(
                  (p) => p.prodcode === newPrice.prodCode && p.effdate === newPrice.effDate
                )
              return (
                <>
                  {isDup && (
                    <p className="text-[11px] font-semibold text-maroon dark:text-red-300">
                      A price entry for {newPrice.prodCode} on {newPrice.effDate} already exists.
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={isDup}
                    className="px-4 py-2 bg-primary-green text-white text-xs font-semibold rounded hover:bg-primary-hover transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Add Price Entry
                  </button>
                </>
              )
            })()}
          </form>
        )}

        {/* Effective Price As-Of Tester (reads SQL function get_price_as_of) */}
        <form
          onSubmit={handleLookupAsOf}
          className="p-4 border border-leaf-green/20 rounded-lg bg-emerald-50/40 dark:bg-emerald-950/20 shadow-card space-y-3"
        >
          <div className="flex items-center gap-1.5 text-xs font-bold text-primary-green dark:text-leaf-green">
            <DollarSign className="w-4 h-4" />
            <span>Verify Historical Rate (get_price_as_of)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={lookupForm.prodCode}
              onChange={(e) => setLookupForm({ ...lookupForm, prodCode: e.target.value })}
              className="p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
              required
            >
              {products.map((p) => (
                <option key={p.prodcode} value={p.prodcode}>
                  {p.prodcode}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={lookupForm.asOfDate}
              onChange={(e) => setLookupForm({ ...lookupForm, asOfDate: e.target.value })}
              className="p-1.5 border border-gray-300 dark:border-dark-border rounded text-xs bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
              required
            />
            <button
              type="submit"
              className="px-4 py-1.5 bg-leaf-green text-white text-xs font-semibold rounded hover:bg-emerald-700 transition shadow-sm"
            >
              Lookup Price
            </button>
          </div>
          {lookupResult && (
            <p className="text-xs font-mono font-semibold text-primary-green dark:text-leaf-green">
              {lookupResult}
            </p>
          )}
        </form>
      </div>

      {/* Price History Table */}
      <div className="overflow-x-auto border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF7F0] dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border uppercase text-muted-text dark:text-dark-muted font-semibold select-none">
            <tr>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('prodcode')}>
                <div className="flex items-center gap-1.5">
                  <span>Product</span>
                  <SortChevron active={sortField === 'prodcode'} ascending={sortAsc} />
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('effdate')}>
                <div className="flex items-center gap-1.5">
                  <span>Effective Date</span>
                  <SortChevron active={sortField === 'effdate'} ascending={sortAsc} />
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('unitprice')}>
                <div className="flex items-center gap-1.5">
                  <span>Unit Price</span>
                  <SortChevron active={sortField === 'unitprice'} ascending={sortAsc} />
                </div>
              </th>
              {canSeeStamp && (
                <>
                  <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('rateStatus')}>
                    <div className="flex items-center gap-1.5">
                      <span>Status</span>
                      <SortChevron active={sortField === 'rateStatus'} ascending={sortAsc} />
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
            {sortedPrices.length === 0 ? (
              <tr>
                <td
                  colSpan={canSeeStamp ? 6 : 4}
                  className="p-6 text-center text-muted-text dark:text-dark-muted"
                >
                  No price records found.
                </td>
              </tr>
            ) : (
              sortedPrices.map((row) => {
                const compositeKey = `${row.prodcode}-${row.effdate}`
                const isEditing = editingKey === compositeKey

                return (
                  <tr
                    key={compositeKey}
                    className={`transition ${
                      row.isCurrentActive
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/25 border-l-4 border-l-primary-green dark:border-l-leaf-green'
                        : row.is_deleted
                        ? 'bg-rose-50/40 dark:bg-rose-950/15 text-muted-text'
                        : 'hover:bg-gray-50/70 dark:hover:bg-dark-border/40'
                    }`}
                  >
                    <td className="p-3">
                      <span className="font-mono font-semibold text-primary-green dark:text-leaf-green">
                        {row.prodcode}
                      </span>{' '}
                      <span className="text-gray-600 dark:text-gray-300">
                        {row.product?.description ? `— ${row.product.description}` : ''}
                      </span>
                    </td>

                    <td className="p-3 font-mono text-xs">{row.effdate}</td>

                    <td className="p-3 font-mono font-semibold text-primary-green dark:text-leaf-green">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          value={editUnitPrice}
                          onChange={(e) => setEditUnitPrice(e.target.value)}
                          className="p-1 border rounded text-xs w-28 bg-white dark:bg-dark-bg"
                        />
                      ) : (
                        `$${Number(row.unitprice).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                        })}`
                      )}
                    </td>

                    {/* Status & Stamp Columns - Admin / Superadmin Only */}
                    {canSeeStamp && (
                      <>
                        <td className="p-3 whitespace-nowrap">
                          {row.isCurrentActive ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-primary-green dark:text-leaf-green border border-leaf-green/40 shadow-xs">
                              ★ Current Active Price
                            </span>
                          ) : row.isFutureScheduled ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-300/40">
                              ⏳ Future Scheduled
                            </span>
                          ) : row.is_deleted ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 dark:bg-rose-950/50 text-maroon dark:text-rose-300 border border-maroon/20">
                              ✕ Inactive
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 dark:bg-dark-border text-muted-text dark:text-dark-muted">
                              Past Rate
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-[11px] font-mono text-muted-text dark:text-dark-muted">
                          {row.stamp || '-'}
                        </td>
                      </>
                    )}

                    <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleUpdatePrice(row.prodcode, row.effdate)}
                            className="px-2 py-1 bg-leaf-green text-white rounded text-xs hover:bg-emerald-700 font-medium"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingKey(null)}
                            className="px-2 py-1 border border-gray-300 dark:border-dark-border rounded text-xs text-gray-500 hover:bg-gray-100"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          {canEdit && !row.is_deleted && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingKey(compositeKey)
                                setEditUnitPrice(String(row.unitprice))
                              }}
                              className="px-2 py-1 rounded text-xs text-leaf-green hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-leaf-green/30"
                            >
                              Edit
                            </button>
                          )}
                          {canDel && !row.is_deleted && (
                            <button
                              type="button"
                              onClick={() => handleDeletePrice(row.prodcode, row.effdate)}
                              className="px-2 py-1 rounded text-xs text-maroon hover:bg-red-50 dark:hover:bg-red-950/40 border border-maroon/30"
                            >
                              Delete
                            </button>
                          )}
                          {canDel && row.is_deleted && isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleRestorePrice(row.prodcode, row.effdate)}
                              className="px-2 py-1 rounded text-xs text-leaf-green hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-leaf-green/40 font-medium"
                            >
                              Restore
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
  )
}
