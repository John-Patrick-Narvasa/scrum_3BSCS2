'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createSaleAction, getCustomerPreviousOrdersAction } from '@/lib/actions/sales.actions'
import { getPriceAsOfDateAction } from '@/lib/actions/prod.actions'
import { Plus, Trash2, ArrowLeft, CheckCircle2, AlertCircle, ShoppingCart, History } from 'lucide-react'

interface Props {
  customers: { custno: string; custname: string | null; payterm?: string | null; payterms?: string | null }[]
  employees: { empno: string; firstname: string | null; lastname: string | null }[]
  products: {
    prodcode: string
    description: string | null
    unit: string | null
    currentPrice: number | null
  }[]
  role: string
  rights: string[]
  onSuccess?: (message?: string) => void
}

export default function NewOrderForm({ customers, employees, products, role, rights, onSuccess }: Props) {
  const isAdmin = role === 'admin' || role === 'superadmin'
  const canAdd = isAdmin || rights.includes('SALE_ADD')

  const [header, setHeader] = useState({
    salesDate: new Date().toISOString().split('T')[0],
    custNo: customers[0]?.custno ?? '',
    empNo: employees[0]?.empno ?? '',
  })

  const [lines, setLines] = useState<{ prodCode: string; quantity: number }[]>([
    { prodCode: products[0]?.prodcode ?? '', quantity: 1 },
  ])

  const [effectivePrices, setEffectivePrices] = useState<Record<string, number>>({})
  const [previousOrders, setPreviousOrders] = useState<
    { transno: string; salesdate: string; lines: { prodCode: string; quantity: number }[] }[]
  >([])
  const [selectedCopyOrder, setSelectedCopyOrder] = useState('')
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Fetch customer's previous orders for history-assisted repeat ordering (per logged-in account)
  useEffect(() => {
    let cancelled = false
    setSelectedCopyOrder('')
    setPreviousOrders([])
    if (!header.custNo) {
      return
    }
    getCustomerPreviousOrdersAction(header.custNo).then((res) => {
      if (!cancelled) {
        setPreviousOrders(res.success ? (res.orders ?? []) : [])
      }
    })
    return () => {
      cancelled = true
    }
  }, [header.custNo])

  function handleCopyFromPreviousOrder(transNo: string) {
    setSelectedCopyOrder(transNo)
    const found = previousOrders.find((o) => o.transno === transNo)
    if (!found) return
    const validLines = found.lines.filter((l) => products.some((p) => p.prodcode === l.prodCode))
    if (validLines.length > 0) {
      setLines(validLines)
    }
  }

  // Dynamically resolve exact effective price in force as of transaction date (get_price_as_of)
  useEffect(() => {
    let isCancelled = false
    async function fetchAsOfPrices() {
      const uniqueCodes = Array.from(new Set(lines.map((l) => l.prodCode).filter(Boolean)))
      if (uniqueCodes.length === 0 || !header.salesDate) return

      const newMap: Record<string, number> = {}
      for (const code of uniqueCodes) {
        try {
          const res = await getPriceAsOfDateAction({ prodCode: code, asOfDate: header.salesDate })
          if (res.success && typeof res.unitPrice === 'number') {
            newMap[code] = res.unitPrice
          }
        } catch {
          // ignore fallback
        }
      }
      if (!isCancelled) {
        setEffectivePrices((prev) => ({ ...prev, ...newMap }))
      }
    }
    fetchAsOfPrices()
    return () => {
      isCancelled = true
    }
  }, [header.salesDate, lines.map((l) => l.prodCode).join(',')])

  const allSelectedCodes = lines.map((l) => l.prodCode)
  const allProductsSelected = products.length > 0 && products.every((p) => allSelectedCodes.includes(p.prodcode))

  function addLineRow() {
    const unused = products.find((p) => !lines.some((l) => l.prodCode === p.prodcode))
    if (!unused) return
    setLines([...lines, { prodCode: unused.prodcode, quantity: 1 }])
  }

  function removeLineRow(index: number) {
    if (lines.length === 1) return
    setLines(lines.filter((_, idx) => idx !== index))
  }

  function updateLine(index: number, field: 'prodCode' | 'quantity', value: string | number) {
    if (field === 'prodCode') {
      const targetProdCode = String(value)
      // Check if product is already in another line
      const existingIndex = lines.findIndex((l, idx) => idx !== index && l.prodCode === targetProdCode)
      if (existingIndex !== -1) {
        // Increment quantity of existing line instead of adding duplicate
        setLines(
          lines.map((l, idx) => (idx === existingIndex ? { ...l, quantity: l.quantity + 1 } : l))
        )
        return
      }
    }

    setLines(
      lines.map((line, idx) =>
        idx === index
          ? { ...line, [field]: field === 'quantity' ? Math.max(1, Number(value) || 1) : String(value) }
          : line
      )
    )
  }

  const estimatedTotal = lines.reduce((sum, l) => {
    const prod = products.find((p) => p.prodcode === l.prodCode)
    const unitPrice = effectivePrices[l.prodCode] ?? prod?.currentPrice ?? 0
    return sum + unitPrice * (Number(l.quantity) || 0)
  }, 0)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFeedback(null)
    setSubmitting(true)

    const res = await createSaleAction({ header, lines })
    setSubmitting(false)

    if (res.success) {
      setFeedback({ type: 'ok', text: res.message! })
      setLines([{ prodCode: products[0]?.prodcode ?? '', quantity: 1 }])
      if (onSuccess) onSuccess(res.message)
    } else {
      setFeedback({ type: 'err', text: res.error || JSON.stringify(res.errors) })
    }
  }

  return (
    <div className="space-y-5 text-xs">
      {feedback && (
        <div
          role="alert"
          className={`p-3.5 rounded-lg text-xs border flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-leaf-green text-primary-green dark:text-leaf-green'
              : 'bg-red-50 dark:bg-red-950/30 border-maroon text-maroon dark:text-red-300'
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

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Header Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-gray-50/70 dark:bg-dark-bg/60 border border-gray-200 dark:border-dark-border rounded-lg">
          <div>
            <label className="block font-semibold mb-1 text-charcoal-text dark:text-dark-text">
              Transaction Date
            </label>
            <input
              type="date"
              value={header.salesDate}
              onChange={(e) => setHeader({ ...header, salesDate: e.target.value })}
              className="w-full p-2 border rounded-lg bg-white dark:bg-dark-surface"
              required
            />
          </div>

          <div>
            <label className="block font-semibold mb-1 text-charcoal-text dark:text-dark-text">
              Customer Account
            </label>
            <select
              value={header.custNo}
              onChange={(e) => setHeader({ ...header, custNo: e.target.value })}
              className="w-full p-2 border rounded-lg bg-white dark:bg-dark-surface"
              required
            >
              <option value="">Select Customer...</option>
              {customers.map((c) => (
                <option key={c.custno} value={c.custno}>
                  {c.custno} — {c.custname} ({c.payterm || c.payterms || 'COD'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1 text-charcoal-text dark:text-dark-text">
              Salesperson / Account Executive
            </label>
            <select
              value={header.empNo}
              onChange={(e) => setHeader({ ...header, empNo: e.target.value })}
              className="w-full p-2 border rounded-lg bg-white dark:bg-dark-surface"
              required
            >
              <option value="">Select Staff...</option>
              {employees.map((emp) => (
                <option key={emp.empno} value={emp.empno}>
                  {emp.empno} — {emp.lastname}, {emp.firstname}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* History-assisted Copy from Previous Order */}
        {previousOrders.length > 0 && (
          <div className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-dark-bg border border-gray-200 dark:border-dark-border flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-primary-green dark:text-leaf-green">
              <History className="w-4 h-4" />
              <span>Copy from previous order (auto-repriced for {header.salesDate}):</span>
            </div>
            <select
              aria-label="Copy from previous order"
              value={selectedCopyOrder}
              onChange={(e) => handleCopyFromPreviousOrder(e.target.value)}
              className="p-1.5 border border-gray-300 dark:border-dark-border rounded bg-white dark:bg-dark-surface text-xs min-w-[240px]"
            >
              <option value="">Select a previous order...</option>
              {previousOrders.map((o) => (
                <option key={o.transno} value={o.transno}>
                  {o.transno} ({o.salesdate}) — {o.lines.length} item(s)
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Order Line Items */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-charcoal-text dark:text-dark-text flex items-center gap-1.5">
                <ShoppingCart className="w-4 h-4 text-primary-green" />
                <span>Order Line Items</span>
              </h3>
              <p className="text-[11px] text-muted-text">
                Duplicate SKUs are whited out. Simply increment the quantity if ordering more units.
              </p>
            </div>
            <button
              type="button"
              disabled={allProductsSelected}
              onClick={addLineRow}
              className="px-3 py-1.5 bg-leaf-green text-white rounded-md font-bold hover:bg-emerald-700 transition shadow-sm inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
              title={allProductsSelected ? 'All catalog items already in order' : 'Add another item'}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Line</span>
            </button>
          </div>

          <div className="space-y-2 border border-gray-200 dark:border-dark-border rounded-lg p-3 bg-white dark:bg-dark-surface">
            {lines.map((line, index) => {
              const prod = products.find((p) => p.prodcode === line.prodCode)
              const resolvedPrice = effectivePrices[line.prodCode] ?? prod?.currentPrice
              const isUnpriced = resolvedPrice === null || resolvedPrice === undefined || resolvedPrice <= 0
              const unitPrice = resolvedPrice ?? 0
              const lineSubtotal = unitPrice * (Number(line.quantity) || 0)

              return (
                <div
                  key={index}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 rounded-lg border border-gray-100 dark:border-dark-border bg-gray-50/50 dark:bg-dark-bg/40"
                >
                  <div className="sm:col-span-6">
                    <select
                      value={line.prodCode}
                      onChange={(e) => updateLine(index, 'prodCode', e.target.value)}
                      className="w-full p-2 border rounded bg-white dark:bg-dark-surface font-mono"
                      required
                    >
                      <option value="" disabled>Select Product...</option>
                      {products.map((p) => {
                        const isAlreadyChosen = lines.some((l, idx) => idx !== index && l.prodCode === p.prodcode)
                        const pUnitPrice = effectivePrices[p.prodcode] ?? p.currentPrice
                        return (
                          <option
                            key={p.prodcode}
                            value={p.prodcode}
                            disabled={isAlreadyChosen}
                            className={isAlreadyChosen ? 'opacity-30 text-gray-400 bg-gray-100' : ''}
                          >
                            {p.prodcode} — {p.description} {isAlreadyChosen ? '(Already in order — increase quantity)' : ''} (
                            {pUnitPrice !== null && pUnitPrice !== undefined ? `$${pUnitPrice.toFixed(2)}/${p.unit}` : 'No price'}
                            )
                          </option>
                        )
                      })}
                    </select>
                    {isUnpriced && line.prodCode && (
                      <div className="mt-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                        No active price on {header.salesDate} — add a price before saving.
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <input
                      type="number"
                      min={1}
                      value={line.quantity}
                      onChange={(e) => updateLine(index, 'quantity', e.target.value)}
                      className="w-full p-2 border rounded bg-white dark:bg-dark-surface font-mono text-center"
                      placeholder="Qty"
                      required
                    />
                  </div>

                  <div className="sm:col-span-3 text-right">
                    <div className="font-mono font-bold text-xs text-primary-green dark:text-leaf-green">
                      ${lineSubtotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </div>
                    <div className="text-[10px] font-mono text-muted-text">
                      @ ${unitPrice.toFixed(2)}/{prod?.unit ?? 'unit'}
                    </div>
                  </div>

                  <div className="sm:col-span-1 text-right">
                    <button
                      type="button"
                      onClick={() => removeLineRow(index)}
                      disabled={lines.length === 1}
                      className="p-1.5 text-maroon hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition disabled:opacity-20"
                      title="Remove line item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}

            <div className="flex items-center justify-between pt-3 border-t font-semibold">
              <span className="text-muted-text">Estimated Total (Calculated via get_price_as_of):</span>
              <span className="font-mono text-base font-extrabold text-primary-green dark:text-leaf-green">
                ${estimatedTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 bg-primary-green hover:bg-primary-hover text-white rounded-lg font-bold shadow-md transition disabled:opacity-50"
          >
            {submitting ? 'Creating Order...' : 'Submit Sales Order'}
          </button>
        </div>
      </form>
    </div>
  )
}
