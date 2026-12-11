'use client'

import { useState, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useFeedbackToast } from '@/components/ui/ToastProvider'
import CascadeDeleteModal from '@/components/CascadeDeleteModal'
import {
  createJobAction,
  updateJobAction,
  deleteJobAction,
  restoreJobAction,
} from '@/lib/actions/hr.actions'
import { Database } from '@/types/database.types'
import {
  Briefcase,
  Plus,
  Search,
  Pencil,
  Trash2,
  RotateCcw,
  X,
  AlertTriangle,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import ModalErrorBanner from '@/components/ModalErrorBanner'

type JobRow = Database['public']['Tables']['job']['Row']

interface Props {
  initialJobs: JobRow[]
  total: number
  role: string
  rights: string[]
  initialQuery: string
  initialStatus: 'Active' | 'Inactive' | 'All'
}

type SortField = 'jobcode' | 'jobdesc' | 'status' | 'stamp'

export default function JobManager({
  initialJobs,
  total,
  role,
  rights,
  initialQuery,
  initialStatus,
}: Props) {
  const router = useRouter()
  const isAdmin = role === 'admin' || role === 'superadmin'
  const canSeeStamp = isAdmin
  const canAdd = isAdmin || rights.includes('JOB_ADD')
  const canEdit = isAdmin || rights.includes('JOB_EDIT')
  const canDel = isAdmin || rights.includes('JOB_DEL')

  const [jobs, setJobs] = useState(initialJobs)
  useEffect(() => {
    setJobs(initialJobs)
  }, [initialJobs])

  const [q, setQ] = useState(initialQuery)
  const [cascadeTarget, setCascadeTarget] = useState<{ id: string; label: string } | null>(null)
  const [status, setStatus] = useState<'Active' | 'Inactive' | 'All'>(initialStatus)
  const [, setFeedback] = useFeedbackToast()

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [newJob, setNewJob] = useState({ jobCode: '', jobDesc: '' })
  const [editingJob, setEditingJob] = useState<JobRow | null>(null)
  const [editDesc, setEditDesc] = useState('')
  const [deleteConfirmJob, setDeleteConfirmJob] = useState<JobRow | null>(null)
  const [modalError, setModalError] = useState<{ text: string; details?: string } | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Sorting
  const [sortField, setSortField] = useState<SortField>('jobcode')
  const [sortAsc, setSortAsc] = useState(true)

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortAsc(!sortAsc)
    } else {
      setSortField(field)
      setSortAsc(true)
    }
  }

  const sortedJobs = useMemo(() => {
    return [...jobs].sort((a, b) => {
      let valA: string = ''
      let valB: string = ''

      if (sortField === 'jobcode') {
        valA = a.jobcode
        valB = b.jobcode
      } else if (sortField === 'jobdesc') {
        valA = (a.jobdesc || '').toLowerCase()
        valB = (b.jobdesc || '').toLowerCase()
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
  }, [jobs, sortField, sortAsc])

  function handleFilter(e: React.FormEvent) {
    e.preventDefault()
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (isAdmin && status) params.set('status', status)
    router.push(`/dashboard/hr/jobs?${params.toString()}`)
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (isSubmitting) return
    setFeedback(null)
    setModalError(null)
    setIsSubmitting(true)
    try {
      const res = await createJobAction(newJob)
      if (res.success) {
        setFeedback({ type: 'ok', text: res.message! })
        setNewJob({ jobCode: '', jobDesc: '' })
        setIsAddModalOpen(false)
        window.scrollTo({ top: 0, behavior: 'smooth' })
        router.refresh()
      } else {
        setModalError({
          text: res.error || 'Failed to create job title.',
          details: res.errors ? JSON.stringify(res.errors, null, 2) : undefined,
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault()
    if (!editingJob || isSubmitting) return
    setFeedback(null)
    setModalError(null)
    setIsSubmitting(true)
    try {
      const res = await updateJobAction({ jobCode: editingJob.jobcode, jobDesc: editDesc })
      if (res.success) {
        setFeedback({ type: 'ok', text: res.message! })
        setEditingJob(null)
        window.scrollTo({ top: 0, behavior: 'smooth' })
        router.refresh()
      } else {
        setModalError({
          text: res.error || 'Failed to update job title.',
          details: res.errors ? JSON.stringify(res.errors, null, 2) : undefined,
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleConfirmDelete() {
    if (!deleteConfirmJob) return
    const jobCode = deleteConfirmJob.jobcode
    const jobLabel = `${jobCode}${deleteConfirmJob.jobdesc ? ` (${deleteConfirmJob.jobdesc})` : ''}`
    setDeleteConfirmJob(null)
    setFeedback(null)

    const res = await deleteJobAction({ jobCode })
    if (res.success) {
      setFeedback({ type: 'ok', text: res.message! })
      router.refresh()
    } else {
      setFeedback({
        type: 'err',
        text: res.error || 'Failed to deactivate job title.',
        details: 'Active job history records or employees are assigned to this job title.',
        action: {
          label: 'Read more',
          onClick: () => setCascadeTarget({ id: jobCode, label: jobLabel }),
        },
      })
    }
  }

  async function handleRestore(jobCode: string) {
    setFeedback(null)
    const res = await restoreJobAction({ jobCode })
    if (res.success) {
      setFeedback({ type: 'ok', text: res.message! })
      setJobs((prev) =>
        status === 'Inactive'
          ? prev.filter((j) => j.jobcode !== jobCode)
          : prev.map((j) => (j.jobcode === jobCode ? { ...j, is_deleted: false } : j))
      )
      router.refresh()
    } else {
      setFeedback({ type: 'err', text: res.error! })
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-lg p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-primary-green dark:text-leaf-green" />
            <h1 className="text-xl sm:text-2xl font-bold text-charcoal-text dark:text-dark-text tracking-tight">
              HR — Job Roles & Titles
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted-text dark:text-dark-muted mt-1">
            Role: <span className="font-mono font-semibold text-primary-green dark:text-leaf-green">{role.toUpperCase()}</span> • Total Registered Jobs: {total}
          </p>
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="px-4 py-2 bg-primary-green hover:bg-primary-hover text-white text-xs font-bold rounded-lg transition shadow-sm flex items-center gap-1.5 self-start sm:self-center"
          >
            <Plus className="w-4 h-4" />
            <span>Add Job Role</span>
          </button>
        )}
      </div>

      {/* Filter Bar with Search */}
      <div className="bg-white dark:bg-dark-surface p-3.5 rounded-lg border border-gray-200 dark:border-dark-border shadow-card flex flex-col sm:flex-row gap-3 items-center justify-between">
        <form onSubmit={handleFilter} className="flex flex-1 flex-wrap gap-2 items-center w-full">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              placeholder="Search Job Code or Description..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
            />
          </div>

          {isAdmin && (
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'Active' | 'Inactive' | 'All')}
              className="p-1.5 border border-gray-300 dark:border-dark-border rounded-md text-xs bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active Only</option>
              <option value="Inactive">Inactive (Soft-Deleted)</option>
            </select>
          )}

          <button
            type="submit"
            className="px-4 py-1.5 bg-primary-green text-white text-xs font-semibold rounded-md hover:bg-primary-hover transition shadow-sm"
          >
            Filter
          </button>
        </form>
      </div>

      {/* Jobs Table */}
      <div className="overflow-x-auto border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF7F0] dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border uppercase text-muted-text dark:text-dark-muted font-semibold tracking-wider">
            <tr>
              <th
                onClick={() => handleSort('jobcode')}
                className="p-3 cursor-pointer hover:text-primary-green transition select-none"
              >
                <div className="flex items-center gap-1.5">
                  <span>Job Code</span>
                  {sortField === 'jobcode' ? (
                    sortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                  ) : (
                    <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                  )}
                </div>
              </th>

              <th
                onClick={() => handleSort('jobdesc')}
                className="p-3 cursor-pointer hover:text-primary-green transition select-none"
              >
                <div className="flex items-center gap-1.5">
                  <span>Job Description</span>
                  {sortField === 'jobdesc' ? (
                    sortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                  ) : (
                    <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                  )}
                </div>
              </th>

              {canSeeStamp && (
                <th
                  onClick={() => handleSort('status')}
                  className="p-3 cursor-pointer hover:text-primary-green transition select-none"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Status</span>
                    {sortField === 'status' ? (
                      sortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                    ) : (
                      <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                    )}
                  </div>
                </th>
              )}

              {canSeeStamp && (
                <th
                  onClick={() => handleSort('stamp')}
                  className="p-3 cursor-pointer hover:text-primary-green transition select-none"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Audit Stamp</span>
                    {sortField === 'stamp' ? (
                      sortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                    ) : (
                      <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                    )}
                  </div>
                </th>
              )}

              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
            {sortedJobs.length === 0 ? (
              <tr>
                <td
                  colSpan={canSeeStamp ? 5 : 3}
                  className="p-6 text-center text-muted-text dark:text-dark-muted"
                >
                  No job titles found matching the filter criteria.
                </td>
              </tr>
            ) : (
              sortedJobs.map((j) => (
                <tr
                  key={j.jobcode}
                  className={`transition ${
                    j.is_deleted
                      ? 'bg-rose-50/40 dark:bg-rose-950/15 text-muted-text'
                      : 'hover:bg-gray-50/70 dark:hover:bg-dark-border/40'
                  }`}
                >
                  <td className="p-3 font-mono font-semibold text-primary-green dark:text-leaf-green">
                    {j.jobcode}
                  </td>
                  <td className="p-3 font-medium text-charcoal-text dark:text-dark-text">
                    {j.jobdesc}
                  </td>

                  {/* Status Column - Admin / Superadmin Only */}
                  {canSeeStamp && (
                    <td className="p-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          j.is_deleted ? 'badge-inactive' : 'badge-active'
                        }`}
                      >
                        {j.is_deleted ? 'Inactive' : 'Active'}
                      </span>
                    </td>
                  )}

                  {/* Stamp Column - Admin / Superadmin Only */}
                  {canSeeStamp && (
                    <td className="p-3 text-[11px] font-mono text-muted-text dark:text-dark-muted">
                      {j.stamp || '-'}
                    </td>
                  )}

                  <td className="p-3 text-right space-x-1 whitespace-nowrap">
                    {canEdit && !j.is_deleted && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingJob(j)
                          setEditDesc(j.jobdesc ?? '')
                        }}
                        className="p-1.5 text-leaf-green hover:text-emerald-800 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded transition"
                        title="Edit Job Description"
                        aria-label="Edit Job Description"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}

                    {canDel && !j.is_deleted && (
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmJob(j)}
                        className="p-1.5 text-maroon hover:text-red-800 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition"
                        title="Deactivate Job Title"
                        aria-label="Delete Job Title"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}

                    {canDel && j.is_deleted && isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleRestore(j.jobcode)}
                        className="p-1.5 text-banana-gold hover:text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded transition"
                        title="Restore Job Title"
                        aria-label="Restore Job Title"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL 1: Create Job Title Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-gray-200 dark:border-dark-border">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-primary-green dark:text-leaf-green" />
                <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text">
                  Create New Job Title
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalError(null)
                  setIsAddModalOpen(false)
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ModalErrorBanner error={modalError?.text ?? null} details={modalError?.details} />

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-charcoal-text dark:text-dark-text">
                  Job Code (2–4 characters, e.g. DEV, MGR, QA)
                </label>
                <input
                  placeholder="e.g. DEV"
                  value={newJob.jobCode}
                  onChange={(e) => setNewJob({ ...newJob, jobCode: e.target.value.toUpperCase() })}
                  maxLength={4}
                  className="w-full p-2.5 border rounded-lg font-mono uppercase bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-charcoal-text dark:text-dark-text">
                  Job Description / Role Title (max 20 characters)
                </label>
                <input
                  placeholder="e.g. Software Developer"
                  value={newJob.jobDesc}
                  onChange={(e) => setNewJob({ ...newJob, jobDesc: e.target.value })}
                  maxLength={20}
                  className="w-full p-2.5 border rounded-lg bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                  required
                />
              </div>

              {(() => {
                const code = newJob.jobCode.trim().toUpperCase()
                const desc = newJob.jobDesc.trim().toLowerCase()
                const dupReason =
                  code && jobs.some((j) => j.jobcode.trim().toUpperCase() === code)
                    ? `Job code "${code}" already exists.`
                    : desc && jobs.some((j) => (j.jobdesc ?? '').trim().toLowerCase() === desc)
                    ? `Job description "${newJob.jobDesc.trim()}" already exists.`
                    : null
                return (
                  <>
                    {dupReason && (
                      <p className="text-[11px] font-semibold text-maroon dark:text-red-300 flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{dupReason}</span>
                      </p>
                    )}
                    <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-dark-border">
                      <button
                        type="button"
                        onClick={() => setIsAddModalOpen(false)}
                        className="px-4 py-2 border rounded-lg font-semibold hover:bg-gray-100 dark:hover:bg-dark-border text-gray-700 dark:text-gray-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting || Boolean(dupReason)}
                        className="px-4 py-2 bg-primary-green hover:bg-primary-hover text-white rounded-lg font-bold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isSubmitting ? 'Creating...' : 'Create Job Title'}
                      </button>
                    </div>
                  </>
                )
              })()}
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Edit Job Title Modal */}
      {editingJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-gray-200 dark:border-dark-border">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-primary-green dark:text-leaf-green" />
                <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text">
                  Edit Job Title: {editingJob.jobcode}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalError(null)
                  setEditingJob(null)
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ModalErrorBanner error={modalError?.text ?? null} details={modalError?.details} />

            <form onSubmit={handleUpdate} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-charcoal-text dark:text-dark-text">
                  Job Code (Read-Only)
                </label>
                <input
                  value={editingJob.jobcode}
                  disabled
                  className="w-full p-2.5 border rounded-lg font-mono bg-gray-100 dark:bg-dark-border text-muted-text cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-charcoal-text dark:text-dark-text">
                  Job Description (max 20 characters)
                </label>
                <input
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  maxLength={20}
                  className="w-full p-2.5 border rounded-lg bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-dark-border">
                <button
                  type="button"
                  onClick={() => setEditingJob(null)}
                  className="px-4 py-2 border rounded-lg font-semibold hover:bg-gray-100 dark:hover:bg-dark-border text-gray-700 dark:text-gray-300"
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
      {deleteConfirmJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/40 text-maroon flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6 text-maroon" />
            </div>

            <div className="text-center space-y-1">
              <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text">
                Confirm Job Role Deactivation
              </h2>
              <p className="text-xs text-muted-text dark:text-dark-muted">
                Are you sure you want to soft delete job role{' '}
                <strong className="font-mono text-charcoal-text dark:text-dark-text">
                  {deleteConfirmJob.jobcode}
                </strong>{' '}
                ({deleteConfirmJob.jobdesc})?
              </p>
            </div>

            <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-maroon/20 rounded-lg text-xs text-maroon leading-relaxed">
              In accordance with System Instructions §3: The record will be marked INACTIVE and can only be restored by an administrator. Soft delete is refused if active child rows exist in job history.
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmJob(null)}
                className="px-4 py-2 border rounded-lg text-xs font-semibold hover:bg-gray-100 dark:hover:bg-dark-border text-gray-700 dark:text-gray-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-maroon hover:bg-red-800 text-white rounded-lg text-xs font-bold shadow-sm"
              >
                Yes, Deactivate
              </button>
            </div>
          </div>
        </div>
      )}

      {cascadeTarget && (
        <CascadeDeleteModal
          entityType="job"
          entityId={cascadeTarget.id}
          entityLabel={cascadeTarget.label}
          onClose={() => setCascadeTarget(null)}
          onSuccess={(msg) => {
            setFeedback({ type: 'ok', text: msg })
            router.refresh()
          }}
          onError={(msg) => setFeedback({ type: 'err', text: msg })}
        />
      )}
    </div>
  )
}
