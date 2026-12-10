'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import {
  addJobHistoryAction,
  updateJobHistoryAction,
  deleteJobHistoryAction,
  restoreJobHistoryAction,
} from '@/lib/actions/hr.actions'
import {
  History,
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

import { CareerPositionStatus } from '@/lib/utils/job-history'
import ModalErrorBanner from '@/components/ModalErrorBanner'

interface HistoryRecord {
  empno: string
  jobcode: string
  deptcode: string
  effdate: string
  salary: number | null
  is_deleted?: boolean
  stamp?: string | null
  careerStatus?: CareerPositionStatus
  employee?: {
    empno: string
    firstname: string | null
    lastname: string | null
    sepdate?: string | null
    is_deleted?: boolean | null
  } | null
  job?: { jobcode: string; jobdesc: string | null } | null
  department?: { deptcode: string; deptname: string | null } | null
}

interface Props {
  initialRecords: HistoryRecord[]
  total: number
  canViewSensitive: boolean
  employees: { empno: string; firstname: string | null; lastname: string | null }[]
  jobs: { jobcode: string; jobdesc: string | null }[]
  departments: { deptcode: string; deptname: string | null }[]
  role: string
  rights: string[]
  initialQuery: string
  initialStatus: 'Active' | 'Inactive' | 'All'
}

type SortField = 'employee' | 'job' | 'department' | 'effdate' | 'careerStatus' | 'salary' | 'status' | 'stamp'

export default function JobHistoryManager({
  initialRecords,
  total,
  canViewSensitive,
  employees,
  jobs,
  departments,
  role,
  rights,
  initialQuery,
  initialStatus,
}: Props) {
  const router = useRouter()
  const isAdmin = role === 'admin' || role === 'superadmin'
  const canSeeStamp = isAdmin
  const canAdd = isAdmin || rights.includes('JHIST_ADD')
  const canEdit = isAdmin || rights.includes('JHIST_EDIT')
  const canDel = isAdmin || rights.includes('JHIST_DEL')

  const [q, setQ] = useState(initialQuery)
  const [status, setStatus] = useState<'Active' | 'Inactive' | 'All'>(initialStatus)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string; details?: string } | null>(null)
  const [showErrorDetails, setShowErrorDetails] = useState(false)

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [modalError, setModalError] = useState<{ text: string; details?: string } | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [newForm, setNewForm] = useState({
    empNo: employees[0]?.empno ?? '',
    jobCode: jobs[0]?.jobcode ?? '',
    deptCode: departments[0]?.deptcode ?? '',
    effDate: '',
    salary: '',
  })

  function getRecentHistoryForEmployee(empNo: string) {
    return initialRecords
      .filter((r) => r.empno === empNo && !r.is_deleted)
      .sort((a, b) => (b.effdate || '').localeCompare(a.effdate || ''))
      .slice(0, 3)
  }

  function applyEmployeeHistoryPrefill(empNo: string) {
    const latest = getRecentHistoryForEmployee(empNo)[0]
    if (latest) {
      setNewForm((prev) => ({
        ...prev,
        empNo,
        jobCode: latest.jobcode || prev.jobCode,
        deptCode: latest.deptcode || prev.deptCode,
        salary: latest.salary !== null && latest.salary !== undefined ? String(latest.salary) : '',
      }))
    } else {
      setNewForm((prev) => ({
        ...prev,
        empNo,
        jobCode: jobs[0]?.jobcode ?? '',
        deptCode: departments[0]?.deptcode ?? '',
        salary: '',
      }))
    }
  }

  const [editingRecord, setEditingRecord] = useState<HistoryRecord | null>(null)
  const [editForm, setEditForm] = useState({ deptCode: '', salary: '' })
  const [deleteConfirmRecord, setDeleteConfirmRecord] = useState<HistoryRecord | null>(null)

  // Sorting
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

  const sortedRecords = useMemo(() => {
    return [...initialRecords].sort((a, b) => {
      let valA: string | number = ''
      let valB: string | number = ''

      if (sortField === 'employee') {
        valA = `${a.employee?.lastname || ''} ${a.employee?.firstname || ''} ${a.empno}`.toLowerCase()
        valB = `${b.employee?.lastname || ''} ${b.employee?.firstname || ''} ${b.empno}`.toLowerCase()
      } else if (sortField === 'job') {
        valA = (a.job?.jobdesc || a.jobcode || '').toLowerCase()
        valB = (b.job?.jobdesc || b.jobcode || '').toLowerCase()
      } else if (sortField === 'department') {
        valA = (a.department?.deptname || a.deptcode || '').toLowerCase()
        valB = (b.department?.deptname || b.deptcode || '').toLowerCase()
      } else if (sortField === 'effdate') {
        valA = a.effdate || ''
        valB = b.effdate || ''
      } else if (sortField === 'careerStatus') {
        const rank: Record<string, number> = {
          current: 0,
          latest_separated: 1,
          scheduled: 2,
          past: 3,
          inactive: 4,
        }
        valA = rank[a.careerStatus || 'past'] ?? 3
        valB = rank[b.careerStatus || 'past'] ?? 3
      } else if (sortField === 'salary') {
        valA = a.salary ?? -1
        valB = b.salary ?? -1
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
  }, [initialRecords, sortField, sortAsc])

  function handleFilter(e: React.FormEvent) {
    e.preventDefault()
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (isAdmin && status) params.set('status', status)
    router.push(`/dashboard/hr/history?${params.toString()}`)
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (isSubmitting) return
    setFeedback(null)
    setModalError(null)
    setIsSubmitting(true)
    try {
      const res = await addJobHistoryAction({
        empNo: newForm.empNo,
        jobCode: newForm.jobCode,
        deptCode: newForm.deptCode,
        effDate: newForm.effDate,
        salary: Number(newForm.salary),
      })
      if (res.success) {
        setFeedback({ type: 'ok', text: res.message! })
        setNewForm({
          empNo: employees[0]?.empno ?? '',
          jobCode: jobs[0]?.jobcode ?? '',
          deptCode: departments[0]?.deptcode ?? '',
          effDate: '',
          salary: '',
        })
        setIsAddModalOpen(false)
        window.scrollTo({ top: 0, behavior: 'smooth' })
        router.refresh()
      } else {
        setModalError({
          text: res.error || 'Failed to record job history entry.',
          details: res.errors ? JSON.stringify(res.errors, null, 2) : undefined,
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault()
    if (!editingRecord || isSubmitting) return
    setFeedback(null)
    setModalError(null)
    setIsSubmitting(true)
    try {
      const res = await updateJobHistoryAction({
        empNo: editingRecord.empno,
        jobCode: editingRecord.jobcode,
        effDate: editingRecord.effdate,
        deptCode: editForm.deptCode,
        salary: Number(editForm.salary),
      })
      if (res.success) {
        setFeedback({ type: 'ok', text: res.message! })
        setEditingRecord(null)
        window.scrollTo({ top: 0, behavior: 'smooth' })
        router.refresh()
      } else {
        setModalError({
          text: res.error || 'Failed to update job history record.',
          details: res.errors ? JSON.stringify(res.errors, null, 2) : undefined,
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleConfirmDelete() {
    if (!deleteConfirmRecord) return
    const { empno, jobcode, effdate } = deleteConfirmRecord
    setDeleteConfirmRecord(null)
    setFeedback(null)
    setShowErrorDetails(false)

    const res = await deleteJobHistoryAction({ empNo: empno, jobCode: jobcode, effDate: effdate })
    if (res.success) {
      setFeedback({ type: 'ok', text: res.message! })
      router.refresh()
    } else {
      setFeedback({
        type: 'err',
        text: res.error || 'Failed to deactivate job history record.',
        details:
          'Cannot deactivate this historical career entry if other administrative constraints prevent changes to effective career timelines.',
      })
    }
  }

  async function handleRestore(empNo: string, jobCode: string, effDate: string) {
    setFeedback(null)
    const res = await restoreJobHistoryAction({ empNo, jobCode, effDate })
    if (res.success) {
      setFeedback({ type: 'ok', text: res.message! })
      router.refresh()
    } else {
      setFeedback({ type: 'err', text: res.error! })
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-lg p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-primary-green dark:text-leaf-green" />
            <h1 className="text-xl sm:text-2xl font-bold text-charcoal-text dark:text-dark-text tracking-tight">
              HR — Career & Salary History
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted-text dark:text-dark-muted mt-1">
            Role: <span className="font-mono font-semibold text-primary-green dark:text-leaf-green">{role.toUpperCase()}</span> • Total Career Records: {total} • Salary Visibility: <span className="font-semibold text-primary-green dark:text-leaf-green">{canViewSensitive ? 'Full Access' : 'Masked (RA 10173)'}</span>
          </p>
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={() => {
              applyEmployeeHistoryPrefill(newForm.empNo || employees[0]?.empno || '')
              setIsAddModalOpen(true)
            }}
            className="px-4 py-2 bg-primary-green hover:bg-primary-hover text-white text-xs font-bold rounded-lg transition shadow-sm flex items-center gap-1.5 self-start sm:self-center"
          >
            <Plus className="w-4 h-4" />
            <span>Add Career Entry</span>
          </button>
        )}
      </div>

      {feedback && (
        <div
          role="alert"
          className={`p-3.5 rounded-lg text-sm border space-y-2 transition ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-leaf-green/40 text-primary-green dark:text-leaf-green'
              : 'bg-red-50 dark:bg-red-950/30 border-maroon/40 text-maroon dark:text-red-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-leaf-green" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-maroon" />
              )}
              <span>{feedback.text}</span>
            </div>
            {feedback.details && (
              <button
                type="button"
                onClick={() => setShowErrorDetails(!showErrorDetails)}
                className="text-xs underline hover:no-underline font-semibold"
              >
                {showErrorDetails ? 'Read less' : 'Read more'}
              </button>
            )}
          </div>
          {feedback.details && showErrorDetails && (
            <div className="text-xs p-2.5 bg-white/70 dark:bg-black/30 rounded border border-current font-mono whitespace-pre-wrap">
              {feedback.details}
            </div>
          )}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white dark:bg-dark-surface p-3.5 rounded-lg border border-gray-200 dark:border-dark-border shadow-card flex flex-col sm:flex-row gap-3 items-center justify-between">
        <form onSubmit={handleFilter} className="flex flex-1 flex-wrap gap-2 items-center w-full">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              placeholder="Search Emp No, Job Code, or Dept Code..."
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

      {/* History Table */}
      <div className="overflow-x-auto border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF7F0] dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border uppercase text-muted-text dark:text-dark-muted font-semibold tracking-wider">
            <tr>
              <th
                onClick={() => handleSort('employee')}
                className="p-3 cursor-pointer hover:text-primary-green transition select-none"
              >
                <div className="flex items-center gap-1.5">
                  <span>Employee</span>
                  {sortField === 'employee' ? (
                    sortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                  ) : (
                    <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                  )}
                </div>
              </th>

              <th
                onClick={() => handleSort('job')}
                className="p-3 cursor-pointer hover:text-primary-green transition select-none"
              >
                <div className="flex items-center gap-1.5">
                  <span>Job Role</span>
                  {sortField === 'job' ? (
                    sortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                  ) : (
                    <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                  )}
                </div>
              </th>

              <th
                onClick={() => handleSort('department')}
                className="p-3 cursor-pointer hover:text-primary-green transition select-none"
              >
                <div className="flex items-center gap-1.5">
                  <span>Department</span>
                  {sortField === 'department' ? (
                    sortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                  ) : (
                    <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                  )}
                </div>
              </th>

              <th
                onClick={() => handleSort('effdate')}
                className="p-3 cursor-pointer hover:text-primary-green transition select-none"
              >
                <div className="flex items-center gap-1.5">
                  <span>Effective Date</span>
                  {sortField === 'effdate' ? (
                    sortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                  ) : (
                    <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                  )}
                </div>
              </th>

              <th
                onClick={() => handleSort('careerStatus')}
                className="p-3 cursor-pointer hover:text-primary-green transition select-none"
              >
                <div className="flex items-center gap-1.5">
                  <span>Role Indicator</span>
                  {sortField === 'careerStatus' ? (
                    sortAsc ? <ChevronUp className="w-3.5 h-3.5 text-primary-green" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-green" />
                  ) : (
                    <ChevronsUpDown className="w-3.5 h-3.5 opacity-40" />
                  )}
                </div>
              </th>

              <th
                onClick={() => handleSort('salary')}
                className="p-3 text-right cursor-pointer hover:text-primary-green transition select-none"
              >
                <div className="flex items-center justify-end gap-1.5">
                  <span>Salary</span>
                  {sortField === 'salary' ? (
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
            {sortedRecords.length === 0 ? (
              <tr>
                <td
                  colSpan={canSeeStamp ? 9 : 7}
                  className="p-6 text-center text-muted-text dark:text-dark-muted"
                >
                  No career records found matching criteria.
                </td>
              </tr>
            ) : (
              sortedRecords.map((r) => {
                const rowKey = `${r.empno}-${r.jobcode}-${r.effdate}`
                const posStatus = r.careerStatus || (r.is_deleted ? 'inactive' : 'past')
                return (
                  <tr
                    key={rowKey}
                    className={`transition ${
                      r.is_deleted
                        ? 'bg-rose-50/40 dark:bg-rose-950/15 text-muted-text'
                        : posStatus === 'current'
                        ? 'bg-emerald-50/35 dark:bg-emerald-950/15 hover:bg-emerald-50/60'
                        : 'hover:bg-gray-50/70 dark:hover:bg-dark-border/40'
                    }`}
                  >
                    <td className="p-3">
                      <div className="font-semibold text-charcoal-text dark:text-dark-text">
                        {r.employee ? `${r.employee.lastname}, ${r.employee.firstname}` : 'Employee'}
                      </div>
                      <div className="font-mono text-[11px] text-primary-green dark:text-leaf-green flex items-center gap-1.5">
                        <span>{r.empno}</span>
                        {r.employee?.sepdate && (
                          <span className="text-[10px] text-amber-700 dark:text-amber-300">
                            (Sep: {r.employee.sepdate})
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="p-3">
                      <div className="font-medium text-charcoal-text dark:text-dark-text">
                        {r.job?.jobdesc || r.jobcode}
                      </div>
                      <div className="font-mono text-[11px] text-muted-text">
                        {r.jobcode}
                      </div>
                    </td>

                    <td className="p-3">
                      <div className="font-medium text-charcoal-text dark:text-dark-text">
                        {r.department?.deptname || r.deptcode}
                      </div>
                      <div className="font-mono text-[11px] text-muted-text">
                        {r.deptcode}
                      </div>
                    </td>

                    <td className="p-3 font-mono text-muted-text dark:text-dark-muted">
                      {r.effdate}
                    </td>

                    <td className="p-3 whitespace-nowrap">
                      {posStatus === 'current' && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold badge-active">
                          ★ Current
                        </span>
                      )}
                      {posStatus === 'latest_separated' && (
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold badge-pending"
                          title={`Latest role held before separation on ${r.employee?.sepdate || ''}`}
                        >
                          Latest (Separated)
                        </span>
                      )}
                      {posStatus === 'scheduled' && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                          Scheduled
                        </span>
                      )}
                      {posStatus === 'past' && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 dark:bg-dark-border text-muted-text dark:text-dark-muted">
                          Past
                        </span>
                      )}
                      {posStatus === 'inactive' && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold badge-inactive">
                          Voided
                        </span>
                      )}
                    </td>

                    <td className="p-3 text-right font-mono font-semibold text-charcoal-text dark:text-dark-text">
                      {canViewSensitive && r.salary !== null ? (
                        `$${Number(r.salary).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                      ) : (
                        <span className="text-gray-400 font-normal italic">Masked</span>
                      )}
                    </td>

                    {/* Status Column - Admin / Superadmin Only */}
                    {canSeeStamp && (
                      <td className="p-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            r.is_deleted ? 'badge-inactive' : 'badge-active'
                          }`}
                        >
                          {r.is_deleted ? 'Inactive' : 'Active'}
                        </span>
                      </td>
                    )}

                    {/* Stamp Column - Admin / Superadmin Only */}
                    {canSeeStamp && (
                      <td className="p-3 text-[11px] font-mono text-muted-text dark:text-dark-muted">
                        {r.stamp || '-'}
                      </td>
                    )}

                    <td className="p-3 text-right space-x-1 whitespace-nowrap">
                      {canEdit && !r.is_deleted && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRecord(r)
                            setEditForm({
                              deptCode: r.deptcode,
                              salary: r.salary !== null ? String(r.salary) : '',
                            })
                          }}
                          className="p-1.5 text-leaf-green hover:text-emerald-800 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded transition"
                          title="Edit Career Record"
                          aria-label="Edit Career Record"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}

                      {canDel && !r.is_deleted && (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmRecord(r)}
                          className="p-1.5 text-maroon hover:text-red-800 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition"
                          title="Deactivate Record"
                          aria-label="Delete Record"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      {canDel && r.is_deleted && isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleRestore(r.empno, r.jobcode, r.effdate)}
                          className="p-1.5 text-banana-gold hover:text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded transition"
                          title="Restore Record"
                          aria-label="Restore Record"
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

      {/* MODAL 1: Create Job History Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-gray-200 dark:border-dark-border">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-primary-green dark:text-leaf-green" />
                <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text">
                  Add Career Job History Entry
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
                  Employee
                </label>
                <select
                  value={newForm.empNo}
                  onChange={(e) => applyEmployeeHistoryPrefill(e.target.value)}
                  className="w-full p-2.5 border rounded-lg bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
                  required
                >
                  {employees.map((e) => (
                    <option key={e.empno} value={e.empno}>
                      {e.empno} — {e.lastname}, {e.firstname}
                    </option>
                  ))}
                </select>
              </div>

              {/* History-assisted recent values picker */}
              {getRecentHistoryForEmployee(newForm.empNo).length > 0 && (
                <div className="p-2.5 rounded-lg bg-[#FAF7F0] dark:bg-dark-bg border border-gray-200 dark:border-dark-border space-y-1.5">
                  <div className="text-[11px] font-bold text-primary-green dark:text-leaf-green">
                    Recent Values (click to prefill Job, Dept &amp; Salary):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {getRecentHistoryForEmployee(newForm.empNo).map((hist) => (
                      <button
                        key={`${hist.empno}-${hist.jobcode}-${hist.effdate}`}
                        type="button"
                        onClick={() =>
                          setNewForm((prev) => ({
                            ...prev,
                            jobCode: hist.jobcode,
                            deptCode: hist.deptcode,
                            salary:
                              hist.salary !== null && hist.salary !== undefined
                                ? String(hist.salary)
                                : prev.salary,
                          }))
                        }
                        className="px-2 py-1 rounded bg-white dark:bg-dark-surface border border-gray-300 dark:border-dark-border hover:border-primary-green text-[11px] font-mono transition"
                      >
                        {hist.effdate}: {hist.deptcode}/{hist.jobcode}
                        {canViewSensitive && hist.salary !== null ? ` ($${Number(hist.salary).toLocaleString()})` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-charcoal-text dark:text-dark-text">
                    Job Role
                  </label>
                  <select
                    value={newForm.jobCode}
                    onChange={(e) => setNewForm({ ...newForm, jobCode: e.target.value })}
                    className="w-full p-2.5 border rounded-lg bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
                    required
                  >
                    {jobs.map((j) => (
                      <option key={j.jobcode} value={j.jobcode}>
                        {j.jobcode} — {j.jobdesc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-charcoal-text dark:text-dark-text">
                    Department
                  </label>
                  <select
                    value={newForm.deptCode}
                    onChange={(e) => setNewForm({ ...newForm, deptCode: e.target.value })}
                    className="w-full p-2.5 border rounded-lg bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
                    required
                  >
                    {departments.map((d) => (
                      <option key={d.deptcode} value={d.deptcode}>
                        {d.deptcode} — {d.deptname}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-charcoal-text dark:text-dark-text">
                    Effective Date
                  </label>
                  <input
                    type="date"
                    value={newForm.effDate}
                    onChange={(e) => setNewForm({ ...newForm, effDate: e.target.value })}
                    className="w-full p-2.5 border rounded-lg bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-charcoal-text dark:text-dark-text">
                    Monthly Salary ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g. 45000.00"
                    value={newForm.salary}
                    onChange={(e) => setNewForm({ ...newForm, salary: e.target.value })}
                    className="w-full p-2.5 border rounded-lg bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                    required
                  />
                </div>
              </div>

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
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-primary-green hover:bg-primary-hover text-white rounded-lg font-bold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Saving...' : 'Save Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Edit Job History Modal */}
      {editingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-gray-200 dark:border-dark-border">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-primary-green dark:text-leaf-green" />
                <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text">
                  Edit Job History Entry
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalError(null)
                  setEditingRecord(null)
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ModalErrorBanner error={modalError?.text ?? null} details={modalError?.details} />

            <form onSubmit={handleUpdate} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-charcoal-text dark:text-dark-text">
                    Employee (Read-Only)
                  </label>
                  <input
                    value={`${editingRecord.empno} — ${editingRecord.employee?.lastname || ''}`}
                    disabled
                    className="w-full p-2.5 border rounded-lg bg-gray-100 dark:bg-dark-border text-muted-text cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-charcoal-text dark:text-dark-text">
                    Effective Date (Read-Only)
                  </label>
                  <input
                    value={editingRecord.effdate}
                    disabled
                    className="w-full p-2.5 border rounded-lg bg-gray-100 dark:bg-dark-border text-muted-text cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-charcoal-text dark:text-dark-text">
                  Job Role (Read-Only)
                </label>
                <input
                  value={`${editingRecord.jobcode} — ${editingRecord.job?.jobdesc || ''}`}
                  disabled
                  className="w-full p-2.5 border rounded-lg bg-gray-100 dark:bg-dark-border text-muted-text cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-charcoal-text dark:text-dark-text">
                  Department
                </label>
                <select
                  value={editForm.deptCode}
                  onChange={(e) => setEditForm({ ...editForm, deptCode: e.target.value })}
                  className="w-full p-2.5 border rounded-lg bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                  required
                >
                  {departments.map((d) => (
                    <option key={d.deptcode} value={d.deptcode}>
                      {d.deptcode} — {d.deptname}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-charcoal-text dark:text-dark-text">
                  Monthly Salary ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={editForm.salary}
                  onChange={(e) => setEditForm({ ...editForm, salary: e.target.value })}
                  className="w-full p-2.5 border rounded-lg bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-dark-border">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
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
      {deleteConfirmRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/40 text-maroon flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6 text-maroon" />
            </div>

            <div className="text-center space-y-1">
              <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text">
                Confirm Career Record Deactivation
              </h2>
              <p className="text-xs text-muted-text dark:text-dark-muted">
                Are you sure you want to soft delete the history record for{' '}
                <strong className="font-mono text-charcoal-text dark:text-dark-text">
                  {deleteConfirmRecord.empno}
                </strong>{' '}
                as of <strong className="font-mono">{deleteConfirmRecord.effdate}</strong>?
              </p>
            </div>

            <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-maroon/20 rounded-lg text-xs text-maroon leading-relaxed">
              In accordance with System Instructions §3: The record will be marked INACTIVE and can only be restored by an administrator.
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmRecord(null)}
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
    </div>
  )
}
