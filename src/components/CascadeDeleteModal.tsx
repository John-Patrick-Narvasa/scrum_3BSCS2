'use client'

import { useEffect, useState } from 'react'
import { AlertTriangle, X, Loader2 } from 'lucide-react'
import {
  CascadeEntityType,
  ChildDependencyItem,
  getActiveChildrenAction,
  cascadeSoftDeleteAction,
} from '@/lib/actions/cascade-delete.actions'

interface Props {
  entityType: CascadeEntityType
  entityId: string
  entityLabel: string
  onClose: () => void
  onSuccess: (message: string) => void
  onError: (message: string) => void
}

export default function CascadeDeleteModal({
  entityType,
  entityId,
  entityLabel,
  onClose,
  onSuccess,
  onError,
}: Props) {
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [children, setChildren] = useState<ChildDependencyItem[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError(null)
    getActiveChildrenAction({ entityType, id: entityId }).then((res) => {
      if (!active) return
      if (res.success) {
        setChildren(res.children ?? [])
      } else {
        setLoadError(res.error ?? 'Could not load related records.')
      }
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [entityType, entityId])

  async function handleCascade() {
    setSubmitting(true)
    const res = await cascadeSoftDeleteAction({ entityType, id: entityId })
    setSubmitting(false)
    if (res.success) {
      onSuccess(res.message ?? `${entityId} and related records deactivated.`)
      onClose()
    } else {
      onError(res.error ?? 'Cascade deactivation failed.')
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-dark-border">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-950/40 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 text-maroon" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-charcoal-text dark:text-dark-text">
                Related Active Records Found
              </h2>
              <p className="text-[11px] text-muted-text dark:text-dark-muted">
                Parent: <span className="font-mono font-semibold">{entityLabel}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-3 text-xs flex-1">
          <p className="text-muted-text dark:text-dark-muted leading-relaxed">
            This record cannot be deactivated until its active child records are deactivated first.
            Review the related records below and choose whether to deactivate all of them together.
          </p>

          {loading ? (
            <div className="flex items-center justify-center py-8 text-muted-text gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading related records...</span>
            </div>
          ) : loadError ? (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-maroon/30 text-maroon dark:text-red-300">
              {loadError}
            </div>
          ) : children.length === 0 ? (
            <div className="p-3 rounded-lg bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border text-muted-text">
              No active child records found.
            </div>
          ) : (
            <div className="border border-gray-200 dark:border-dark-border rounded-lg divide-y divide-gray-200 dark:divide-dark-border max-h-60 overflow-y-auto">
              {children.map((c, idx) => (
                <div
                  key={`${c.table}-${c.label}-${idx}`}
                  className="px-3 py-2 flex items-center justify-between gap-3 bg-gray-50/50 dark:bg-dark-bg/50"
                >
                  <div className="min-w-0">
                    <span className="inline-block px-1.5 py-0.5 rounded bg-gray-200 dark:bg-dark-border text-[10px] font-bold uppercase tracking-wide mr-2">
                      {c.table}
                    </span>
                    <span className="font-mono font-semibold text-charcoal-text dark:text-dark-text">
                      {c.label}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-text dark:text-dark-muted shrink-0">
                    {c.detail}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-gray-200 dark:border-dark-border bg-gray-50/60 dark:bg-dark-bg/60">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 border rounded-lg text-xs font-semibold hover:bg-gray-100 dark:hover:bg-dark-border text-charcoal-text dark:text-dark-text"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleCascade}
            disabled={loading || submitting || Boolean(loadError)}
            className="px-4 py-2 bg-maroon hover:bg-red-800 text-white rounded-lg text-xs font-bold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>
              {submitting
                ? 'Deactivating...'
                : `Deactivate ${children.length > 0 ? `All (${children.length + 1})` : 'Parent'}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
