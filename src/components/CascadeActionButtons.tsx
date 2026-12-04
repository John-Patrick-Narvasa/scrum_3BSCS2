// src/components/CascadeActionButtons.tsx
'use client'

import { useState } from 'react'
import {
  CascadeEntity,
  previewDeleteImpactAction,
  cascadeDeleteAction,
  cascadeRestoreAction,
} from '@/lib/actions/cascade.actions'

interface Props {
  entity: CascadeEntity
  recordKey: string
  isDeleted: boolean
  canDelete: boolean
  canRestore: boolean
  onDone: (msg: string, isError?: boolean) => void
}

export function CascadeActionButtons({
  entity,
  recordKey,
  isDeleted,
  canDelete,
  canRestore,
  onDone,
}: Props) {
  const [busy, setBusy] = useState(false)

  async function handleCascadeDelete() {
    setBusy(true)
    const preview = await previewDeleteImpactAction(entity, recordKey)
    if (!preview.success) {
      setBusy(false)
      onDone(preview.error || 'Failed to check related records.', true)
      return
    }

    const entries = Object.entries(preview.impact ?? {}).filter(([, count]) => count > 0)
    const summary =
      entries.length > 0
        ? `\n\nWARNING: The following active related records will ALSO be soft-deleted:\n` +
          entries.map(([tbl, count]) => `• ${tbl}: ${count} record(s)`).join('\n')
        : '\n\nNo active child records are linked to this item.'

    const confirmed = window.confirm(
      `Soft-delete ${entity.toUpperCase()} "${recordKey}"?${summary}`
    )
    if (!confirmed) {
      setBusy(false)
      return
    }

    const res = await cascadeDeleteAction(entity, recordKey)
    setBusy(false)
    if (res.success) {
      onDone(res.message!)
    } else {
      onDone(res.error || 'Cascade delete failed.', true)
    }
  }

  async function handleCascadeRestore() {
    setBusy(true)
    const res = await cascadeRestoreAction(entity, recordKey)
    setBusy(false)
    if (res.success) {
      onDone(res.message!)
    } else {
      onDone(res.error || 'Cascade restore failed.', true)
    }
  }

  return (
    <>
      {!isDeleted && canDelete && (
        <button
          type="button"
          disabled={busy}
          onClick={handleCascadeDelete}
          className="text-red-600 hover:underline disabled:opacity-40"
        >
          {busy ? '...' : 'Delete'}
        </button>
      )}
      {isDeleted && canRestore && (
        <button
          type="button"
          disabled={busy}
          onClick={handleCascadeRestore}
          className="text-amber-600 hover:underline font-medium disabled:opacity-40"
        >
          {busy ? '...' : 'Restore'}
        </button>
      )}
    </>
  )
}
