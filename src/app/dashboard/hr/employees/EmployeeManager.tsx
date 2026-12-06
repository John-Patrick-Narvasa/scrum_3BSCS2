'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import {
  createEmployeeAction,
  updateEmployeeAction,
  deleteEmployeeAction,
  restoreEmployeeAction,
  getEmployeeTimelineAction,
} from '@/lib/actions/hr.actions'
import { Database } from '@/types/database.types'
import {
  UserPlus,
  Briefcase,
  Pencil,
  Trash2,
  RotateCcw,
  Search,
  X,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  FileText,
  Calendar,
} from 'lucide-react'
import { SortChevron } from '@/components/SortChevron'
import { computeCareerPositionStatuses } from '@/lib/utils/job-history'

type EmployeeRow = Database['public']['Tables']['employee']['Row']

interface Props {
  initialEmployees: EmployeeRow[]
  total: number
  canViewSensitive: boolean
  role: string
  rights: string[]
  initialQuery: string
  initialStatus: 'Active' | 'Inactive' | 'All'
}

type SortField = 'empno' | 'name' | 'gender' | 'birthdate' | 'hiredate' | 'sepdate' | 'status' | 'stamp'

export default function EmployeeManager({
  initialEmployees,
  total,
  canViewSensitive,
  role,
  rights,
  initialQuery,
  initialStatus,
}: Props) {
  const router = useRouter()
  const isAdmin = role === 'admin' || role === 'superadmin'
  const canAdd = isAdmin || rights.includes('EMP_ADD')
  const canEdit = isAdmin || rights.includes('EMP_EDIT')
  const canDel = isAdmin || rights.includes('EMP_DEL')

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
  const [addModalError, setAddModalError] = useState<string | null>(null)
  const [deleteConfirmEmp, setDeleteConfirmEmp] = useState<EmployeeRow | null>(null)
  const [editingEmp, setEditingEmp] = useState<EmployeeRow | null>(null)
  const [selectedTimeline, setSelectedTimeline] = useState<{
    empNo: string
    empName: string
    sepDate: string | null
    records: any[]
  } | null>(null)

  // Forms
  const [newEmp, setNewEmp] = useState({
    firstName: '',
    lastName: '',
    gender: 'M' as 'M' | 'F',
    birthDate: '',
    hireDate: '',
    sepDate: '',
  })

  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    gender: 'M' as 'M' | 'F',
    birthDate: '',
    hireDate: '',
    sepDate: '',
  })

  // Sorting
  const [sortField, setSortField] = useState<SortField>('empno')
  const [sortAsc, setSortAsc] = useState(true)

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortAsc(!sortAsc)
    } else {
      setSortField(field)
      setSortAsc(true)
    }
  }

  // Sorted employees list
  const sortedEmployees = useMemo(() => {
    return [...initialEmployees].sort((a, b) => {
      let valA: string | number = ''
      let valB: string | number = ''

      if (sortField === 'empno') {
        valA = a.empno
        valB = b.empno
      } else if (sortField === 'name') {
        valA = `${a.lastname} ${a.firstname}`.toLowerCase()
        valB = `${b.lastname} ${b.firstname}`.toLowerCase()
      } else if (sortField === 'gender') {
        valA = a.gender || ''
        valB = b.gender || ''
      } else if (sortField === 'birthdate') {
        valA = a.birthdate || ''
        valB = b.birthdate || ''
      } else if (sortField === 'hiredate') {
        valA = a.hiredate || ''
        valB = b.hiredate || ''
      } else if (sortField === 'sepdate') {
        valA = a.sepdate || ''
        valB = b.sepdate || ''
      } else if (sortField === 'status') {
        valA = a.is_deleted ? 'Inactive' : a.sepdate ? 'Separated' : 'Active'
        valB = b.is_deleted ? 'Inactive' : b.sepdate ? 'Separated' : 'Active'
      } else if (sortField === 'stamp') {
        valA = a.stamp || ''
        valB = b.stamp || ''
      }

      if (valA < valB) return sortAsc ? -1 : 1
      if (valA > valB) return sortAsc ? 1 : -1
      return 0
    })
  }, [initialEmployees, sortField, sortAsc])

  function handleFilter(e: React.FormEvent) {
    e.preventDefault()
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (status) params.set('status', status)
    router.push(`/dashboard/hr/employees?${params.toString()}`)
  }

  function validate18Years(birthDateStr: string, hireDateStr: string): boolean {
    const birth = new Date(birthDateStr)
    const hire = new Date(hireDateStr)
    if (isNaN(birth.getTime()) || isNaN(hire.getTime())) return false
    const minHire = new Date(birth)
    minHire.setFullYear(minHire.getFullYear() + 18)
    return hire >= minHire
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setFeedback(null)
    setAddModalError(null)

    if (!validate18Years(newEmp.birthDate, newEmp.hireDate)) {
      setAddModalError(
        'Validation error: Employee must be at least 18 years old relative to hire date.'
      )
      return
    }

    const res = await createEmployeeAction(newEmp)
    if (res.success) {
      setAddModalError(null)
      setFeedback({ type: 'ok', text: res.message! })
      setIsAddModalOpen(false)
      setNewEmp({
        firstName: '',
        lastName: '',
        gender: 'M',
        birthDate: '',
        hireDate: '',
        sepDate: '',
      })
      router.refresh()
    } else {
      setAddModalError(
        res.error ||
          (res.errors ? Object.values(res.errors).flat().join(', ') : 'Failed to register employee')
      )
    }
  }

  function startEdit(emp: EmployeeRow) {
    setEditingEmp(emp)
    setEditForm({
      firstName: emp.firstname ?? '',
      lastName: emp.lastname ?? '',
      gender: (emp.gender as 'M' | 'F') || 'M',
      birthDate: emp.birthdate ?? '',
      hireDate: emp.hiredate ?? '',
      sepDate: emp.sepdate ?? '',
    })
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault()
    if (!editingEmp) return
    setFeedback(null)

    if (!validate18Years(editForm.birthDate, editForm.hireDate)) {
      setFeedback({
        type: 'err',
        text: 'Validation error: Employee must be at least 18 years old relative to hire date.',
      })
      return
    }

    const res = await updateEmployeeAction({ empNo: editingEmp.empno, ...editForm })
    if (res.success) {
      setFeedback({ type: 'ok', text: res.message! })
      setEditingEmp(null)
      router.refresh()
    } else {
      setFeedback({ type: 'err', text: res.error || JSON.stringify(res.errors) })
    }
  }

  async function handleConfirmDelete() {
    if (!deleteConfirmEmp) return
    const empNo = deleteConfirmEmp.empno
    setFeedback(null)
    setShowDetails(false)

    const res = await deleteEmployeeAction({ empNo })
    setDeleteConfirmEmp(null)

    if (res.success) {
      setFeedback({ type: 'ok', text: res.message! })
      router.refresh()
    } else {
      // Check if refusal is due to child records
      const errText = res.error || 'Cannot delete employee.'
      const details: string[] = []
      if (errText.toLowerCase().includes('sales') || errText.toLowerCase().includes('jobhistory') || errText.toLowerCase().includes('child')) {
        details.push('Active career job history records linked to this employee.')
        details.push('Active sales order records handled by this employee.')
      }
      setFeedback({
        type: 'err',
        text: errText,
        details: details.length > 0 ? details : undefined,
      })
    }
  }

  async function handleRestore(empNo: string) {
    setFeedback(null)
    const res = await restoreEmployeeAction({ empNo })
    setFeedback(res.success ? { type: 'ok', text: res.message! } : { type: 'err', text: res.error! })
    if (res.success) router.refresh()
  }

  async function handleInspectTimeline(emp: EmployeeRow) {
    const res = await getEmployeeTimelineAction(emp.empno)
    if (res.success && res.data) {
      setSelectedTimeline({
        empNo: emp.empno,
        empName: `${emp.firstname} ${emp.lastname}`,
        sepDate: emp.sepdate ?? null,
        records: res.data.timeline,
      })
    } else {
      setFeedback({ type: 'err', text: res.error || 'Could not load career history' })
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* 1. Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal-text dark:text-dark-text tracking-tight">
            Human Resources — Employees
          </h1>
          <p className="text-xs sm:text-sm text-muted-text dark:text-dark-muted mt-0.5">
            Role: <strong className="font-mono text-primary-green dark:text-leaf-green">{role}</strong> • Total Records: {total} • PII (Birthdate/Salary):{' '}
            <strong>{canViewSensitive ? 'Visible' : 'Masked (RA 10173)'}</strong>
          </p>
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={() => {
              setAddModalError(null)
              setIsAddModalOpen(true)
            }}
            className="px-4 py-2 bg-primary-green hover:bg-primary-hover text-white text-xs font-bold rounded-lg transition shadow-sm inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Employee</span>
          </button>
        )}
      </div>

      {/* Feedback Alert with Read More details for relational blocks */}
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

      {/* Search & Filter Bar */}
      <div className="bg-white dark:bg-dark-surface p-3 rounded-lg border border-gray-200 dark:border-dark-border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <form onSubmit={handleFilter} className="flex flex-1 items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              placeholder="Search empno, first name, last name..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as any)}
            className="p-1.5 text-xs border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active Only</option>
            <option value="Inactive">Inactive</option>
          </select>
          <button
            type="submit"
            className="px-3.5 py-1.5 bg-gray-900 text-white dark:bg-gray-700 text-xs font-semibold rounded-lg hover:bg-black transition"
          >
            Filter
          </button>
        </form>

        {canAdd && (
          <button
            type="button"
            onClick={() => {
              setAddModalError(null)
              setIsAddModalOpen(true)
            }}
            className="px-3 py-1.5 bg-banana-gold text-charcoal-text text-xs font-bold rounded-lg hover:bg-banana-hover transition shadow-sm inline-flex items-center gap-1.5"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>New Employee</span>
          </button>
        )}
      </div>

      {/* Employees Table with Clickable Sorting */}
      <div className="overflow-x-auto border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF7F0] dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border uppercase text-muted-text dark:text-dark-muted font-semibold tracking-wider select-none">
            <tr>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('empno')}>
                <div className="flex items-center gap-1.5">
                  <span>Emp No</span>
                  <SortChevron active={sortField === 'empno'} ascending={sortAsc} />
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('name')}>
                <div className="flex items-center gap-1.5">
                  <span>Full Name</span>
                  <SortChevron active={sortField === 'name'} ascending={sortAsc} />
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('gender')}>
                <div className="flex items-center gap-1.5">
                  <span>Gender</span>
                  <SortChevron active={sortField === 'gender'} ascending={sortAsc} />
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('birthdate')}>
                <div className="flex items-center gap-1.5">
                  <span>Birth Date</span>
                  <SortChevron active={sortField === 'birthdate'} ascending={sortAsc} />
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('hiredate')}>
                <div className="flex items-center gap-1.5">
                  <span>Hire Date</span>
                  <SortChevron active={sortField === 'hiredate'} ascending={sortAsc} />
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('sepdate')}>
                <div className="flex items-center gap-1.5">
                  <span>Sep Date</span>
                  <SortChevron active={sortField === 'sepdate'} ascending={sortAsc} />
                </div>
              </th>
              <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('status')}>
                <div className="flex items-center gap-1.5">
                  <span>Status</span>
                  <SortChevron active={sortField === 'status'} ascending={sortAsc} />
                </div>
              </th>

              {/* Audit Stamp Column (Admin & Superadmin Only §4 & §7) */}
              {isAdmin && (
                <th className="p-3 cursor-pointer hover:text-primary-green transition" onClick={() => handleSort('stamp')}>
                  <div className="flex items-center gap-1.5">
                    <span>Audit Stamp</span>
                    <SortChevron active={sortField === 'stamp'} ascending={sortAsc} />
                  </div>
                </th>
              )}

              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
            {sortedEmployees.length === 0 ? (
              <tr>
                <td colSpan={isAdmin ? 9 : 8} className="p-6 text-center text-gray-400">
                  No employee records found.
                </td>
              </tr>
            ) : (
              sortedEmployees.map((emp) => {
                const isSoftDeleted = emp.is_deleted
                return (
                  <tr
                    key={emp.empno}
                    className={`transition ${
                      isSoftDeleted
                        ? 'bg-rose-50/40 dark:bg-rose-950/10 text-gray-500'
                        : 'hover:bg-gray-50/80 dark:hover:bg-dark-border/40'
                    }`}
                  >
                    <td className="p-3 font-mono font-bold text-charcoal-text dark:text-dark-text">
                      {emp.empno}
                    </td>
                    <td className="p-3 font-medium">
                      {emp.lastname}, {emp.firstname}
                    </td>
                    <td className="p-3">{emp.gender}</td>
                    <td className="p-3 font-mono text-xs">
                      {emp.birthdate ?? <span className="text-gray-400">••••••••</span>}
                    </td>
                    <td className="p-3 font-mono text-xs">{emp.hiredate}</td>
                    <td className="p-3 font-mono text-xs">{emp.sepdate || '-'}</td>
                    <td className="p-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          emp.is_deleted
                            ? 'badge-inactive'
                            : emp.sepdate
                            ? 'badge-pending'
                            : 'badge-active'
                        }`}
                      >
                        {emp.is_deleted ? 'Inactive' : emp.sepdate ? 'Separated' : 'Active'}
                      </span>
                    </td>

                    {/* Admin / Superadmin Audit Stamp Column */}
                    {isAdmin && (
                      <td className="p-3 font-mono text-[11px] text-muted-text dark:text-dark-muted max-w-[200px] truncate" title={emp.stamp || ''}>
                        {emp.stamp || '-'}
                      </td>
                    )}

                    {/* Action Icon Buttons with Tooltips */}
                    <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                      {/* Job History Modal Button */}
                      <button
                        type="button"
                        onClick={() => handleInspectTimeline(emp)}
                        className="p-1.5 text-purple-600 hover:text-purple-800 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/40 rounded transition"
                        title="View Career Job History"
                        aria-label="View Career Job History"
                      >
                        <Briefcase className="w-4 h-4" />
                      </button>

                      {/* Edit Employee */}
                      {canEdit && !emp.is_deleted && (
                        <button
                          type="button"
                          onClick={() => startEdit(emp)}
                          className="p-1.5 text-leaf-green hover:text-emerald-800 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded transition"
                          title="Edit Employee Information"
                          aria-label="Edit Employee"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}

                      {/* Soft Delete Confirmation Modal Button */}
                      {canDel && !emp.is_deleted && (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmEmp(emp)}
                          className="p-1.5 text-maroon hover:text-red-800 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition"
                          title="Soft Delete Employee"
                          aria-label="Delete Employee"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      {/* Restore Employee */}
                      {isAdmin && emp.is_deleted && (
                        <button
                          type="button"
                          onClick={() => handleRestore(emp.empno)}
                          className="p-1.5 text-banana-gold hover:text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded transition"
                          title="Restore Employee Record"
                          aria-label="Restore Employee"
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

      {/* MODAL 1: Create Employee Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-lg p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-dark-border pb-3">
              <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-primary-green" />
                <span>Register New Employee</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  setIsAddModalOpen(false)
                  setAddModalError(null)
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {addModalError && (
              <div
                role="alert"
                className="p-3 rounded-lg border border-maroon bg-red-50 dark:bg-red-950/30 text-maroon dark:text-red-300 text-xs flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-maroon" />
                <span>{addModalError}</span>
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">First Name</label>
                  <input
                    placeholder="First Name"
                    value={newEmp.firstName}
                    onChange={(e) => setNewEmp({ ...newEmp, firstName: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Last Name</label>
                  <input
                    placeholder="Last Name"
                    value={newEmp.lastName}
                    onChange={(e) => setNewEmp({ ...newEmp, lastName: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Gender</label>
                <select
                  value={newEmp.gender}
                  onChange={(e) => setNewEmp({ ...newEmp, gender: e.target.value as any })}
                  className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                >
                  <option value="M">Male (M)</option>
                  <option value="F">Female (F)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Birth Date</label>
                  <input
                    type="date"
                    value={newEmp.birthDate}
                    onChange={(e) => setNewEmp({ ...newEmp, birthDate: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Hire Date</label>
                  <input
                    type="date"
                    value={newEmp.hireDate}
                    onChange={(e) => setNewEmp({ ...newEmp, hireDate: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                    required
                  />
                </div>
              </div>

              <div className="text-[11px] text-muted-text">
                * Note: Employee must be at least 18 years old relative to hire date.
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
                  className="px-4 py-2 bg-primary-green hover:bg-primary-hover text-white rounded-lg font-bold shadow-sm"
                >
                  Create Employee
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Edit Employee Modal */}
      {editingEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-lg p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-dark-border pb-3">
              <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text flex items-center gap-2">
                <Pencil className="w-5 h-5 text-leaf-green" />
                <span>Edit Employee: {editingEmp.empno}</span>
              </h2>
              <button
                type="button"
                onClick={() => setEditingEmp(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdate} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">First Name</label>
                  <input
                    value={editForm.firstName}
                    onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Last Name</label>
                  <input
                    value={editForm.lastName}
                    onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Gender</label>
                <select
                  value={editForm.gender}
                  onChange={(e) => setEditForm({ ...editForm, gender: e.target.value as any })}
                  className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                >
                  <option value="M">Male (M)</option>
                  <option value="F">Female (F)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Birth Date</label>
                  <input
                    type="date"
                    value={editForm.birthDate}
                    onChange={(e) => setEditForm({ ...editForm, birthDate: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Hire Date</label>
                  <input
                    type="date"
                    value={editForm.hireDate}
                    onChange={(e) => setEditForm({ ...editForm, hireDate: e.target.value })}
                    className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Separation Date (Leave empty if employed)</label>
                <input
                  type="date"
                  value={editForm.sepDate}
                  onChange={(e) => setEditForm({ ...editForm, sepDate: e.target.value })}
                  className="w-full p-2 border rounded-lg bg-gray-50 dark:bg-dark-bg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setEditingEmp(null)}
                  className="px-4 py-2 border rounded-lg font-semibold hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary-green hover:bg-primary-hover text-white rounded-lg font-bold shadow-sm"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Dedicated Soft Delete Confirmation Modal */}
      {deleteConfirmEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/40 text-maroon flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6 text-maroon" />
            </div>

            <div className="text-center space-y-1">
              <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text">
                Confirm Employee Soft Deletion
              </h2>
              <p className="text-xs text-muted-text dark:text-dark-muted">
                Are you sure you want to soft delete employee{' '}
                <strong className="font-mono text-charcoal-text dark:text-dark-text">
                  {deleteConfirmEmp.empno}
                </strong>{' '}
                ({deleteConfirmEmp.firstname} {deleteConfirmEmp.lastname})?
              </p>
            </div>

            <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-maroon/20 rounded-lg text-xs text-maroon leading-relaxed">
              In accordance with System Instructions §3: The record will be marked INACTIVE and can only be restored by an administrator. Refused if active sales or job history exists.
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmEmp(null)}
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

      {/* MODAL 4: Career Job History Modal */}
      {selectedTimeline && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-gray-200 dark:border-dark-border flex items-center justify-between bg-[#FAF7F0] dark:bg-dark-bg">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-purple-600" />
                <h2 className="text-base font-bold text-charcoal-text dark:text-dark-text">
                  Career Job History: {selectedTimeline.empName}
                </h2>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-gray-200 dark:bg-dark-border font-bold">
                  {selectedTimeline.empNo}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTimeline(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
              {selectedTimeline.records.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-text">
                  No historical promotions or transfers recorded for this employee.
                </div>
              ) : (
                <div className="space-y-3">
                  {(() => {
                    const statusMap = computeCareerPositionStatuses(
                      selectedTimeline.records.map((r) => ({
                        empno: selectedTimeline.empNo,
                        effdate: r.effdate,
                        jobcode: r.jobcode,
                        is_deleted: r.is_deleted,
                        sepdate: selectedTimeline.sepDate,
                      }))
                    )
                    return selectedTimeline.records.map((item, idx) => {
                      const posStatus =
                        item.careerStatus ||
                        statusMap.get(`${selectedTimeline.empNo}|${item.jobcode}|${item.effdate}`) ||
                        'past'
                      const isCurrent = posStatus === 'current'
                      const isLatestSep = posStatus === 'latest_separated'
                      return (
                        <div
                          key={idx}
                          className={`p-3.5 border rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                            isCurrent
                              ? 'border-primary-green bg-emerald-50/60 dark:bg-emerald-950/25 ring-1 ring-primary-green/30'
                              : isLatestSep
                              ? 'border-amber-400 bg-amber-50/50 dark:bg-amber-950/20'
                              : 'border-gray-200 dark:border-dark-border bg-gray-50/60 dark:bg-dark-bg/60'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-primary-green dark:text-leaf-green">
                                {item.jobcode}
                              </span>
                              <span className="font-semibold text-charcoal-text dark:text-dark-text">
                                {item.job?.jobdesc || 'Job Specification'}
                              </span>
                              {posStatus === 'current' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold badge-active">
                                  ★ Current Role
                                </span>
                              )}
                              {posStatus === 'latest_separated' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold badge-pending">
                                  Latest Held (Separated {selectedTimeline.sepDate})
                                </span>
                              )}
                              {posStatus === 'scheduled' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                  Scheduled
                                </span>
                              )}
                              {posStatus === 'past' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 dark:bg-dark-border text-muted-text">
                                  Past Role
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-muted-text flex items-center gap-2">
                              <span>Dept: {item.deptcode} ({item.department?.deptname || 'Department'})</span>
                              <span>•</span>
                              <span>Effective: <strong>{item.effdate}</strong></span>
                            </div>
                          </div>

                          <div className="font-mono font-bold text-xs bg-white dark:bg-dark-surface px-3 py-1 rounded border border-gray-200 dark:border-dark-border self-start sm:self-auto">
                            Salary: {item.salary !== null ? `₱${Number(item.salary).toLocaleString('en-US', { minimumFractionDigits: 2 })}` : '••••••'}
                          </div>
                        </div>
                      )
                    })
                  })()}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedTimeline(null)}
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
