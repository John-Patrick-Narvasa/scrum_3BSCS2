// src/app/dashboard/admin/rights/AdminRightsManager.tsx
'use client'

import React, { useState, useMemo, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  approveUserAction,
  setUserBlockStatusAction,
  setUserRoleAction,
  setUserRightsAction,
} from '@/lib/actions/admin.actions'
import { reviewRoleRequestAction } from '@/lib/actions/role-request.actions'
import {
  Shield,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  FileText,
  Search,
  KeyRound,
  CheckSquare,
  Square,
  MinusSquare,
  X,
  Lock,
  Unlock,
  UserCheck,
  Users,
} from 'lucide-react'
import { SortChevron } from '@/components/SortChevron'

type UserSortField = 'account' | 'status' | 'role' | 'created_at'
type AuditSortField = 'action_at' | 'action_by' | 'action' | 'table_name' | 'record_key'

interface UserRecord {
  id: string
  email: string
  firstname: string | null
  lastname: string | null
  role: 'user' | 'admin' | 'superadmin'
  status: 'active' | 'pending' | 'blocked'
  created_at: string
}

interface RoleRequestRecord {
  id: string
  user_id: string
  requested_roles: string[]
  reason: string
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  decision_note?: string | null
  created_at: string
  requester?: UserRecord | null
}

interface Props {
  users: UserRecord[]
  catalog: { right_code: string; description: string; module_code: string }[]
  userRightsMap: Record<string, string[]>
  auditLogs: any[] | null
  roleRequests?: RoleRequestRecord[]
  rolePresets?: Record<string, string[]>
  currentRole: string
  currentUserId?: string
}

export default function AdminRightsManager({
  users,
  catalog,
  userRightsMap,
  auditLogs,
  roleRequests = [],
  rolePresets = {},
  currentRole,
  currentUserId,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const isSuperadmin = currentRole === 'superadmin'

  const [modalUser, setModalUser] = useState<UserRecord | null>(null)
  const [modalRights, setModalRights] = useState<string[]>([])
  const [activeSubTab, setActiveSubTab] = useState<'users' | 'requests' | 'audit'>('users')
  const [reviewRequest, setReviewRequest] = useState<RoleRequestRecord | null>(null)
  const [reviewRights, setReviewRights] = useState<string[]>([])
  const [reviewActivatePending, setReviewActivatePending] = useState(true)
  const [reviewNote, setReviewNote] = useState('')
  const [reviewSubmitting, setReviewSubmitting] = useState(false)

  const pendingRequestCount = roleRequests.filter((r) => r.status === 'pending').length

  function openReviewDialog(req: RoleRequestRecord) {
    // Auto-recognize requested roles as preset checkboxes + existing user rights
    const existing = userRightsMap[req.user_id] ?? []
    const presetSet = new Set<string>(existing)
    for (const rk of req.requested_roles ?? []) {
      for (const right of rolePresets[rk] ?? []) {
        presetSet.add(right)
      }
    }
    setReviewRequest(req)
    setReviewRights(Array.from(presetSet))
    setReviewActivatePending(req.requester?.status === 'pending')
    setReviewNote('')
  }

  async function handleReviewDecision(decision: 'approved' | 'rejected') {
    if (!reviewRequest) return
    setReviewSubmitting(true)
    setFeedback(null)
    try {
      const res = await reviewRoleRequestAction({
        requestId: reviewRequest.id,
        decision,
        grantedRights: reviewRights,
        activatePendingUser: reviewActivatePending,
        decisionNote: reviewNote,
      })
      if (!res.success) {
        setFeedback({ type: 'err', text: res.error ?? 'Failed to process request.' })
      } else {
        setFeedback({ type: 'ok', text: res.message ?? `Request ${decision}.` })
        setReviewRequest(null)
        router.refresh()
      }
    } finally {
      setReviewSubmitting(false)
    }
  }
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'pending' | 'blocked'>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // User table sorting
  const [userSortField, setUserSortField] = useState<UserSortField>('created_at')
  const [userSortAsc, setUserSortAsc] = useState(false)

  // Audit table filter & sorting
  const [auditSearch, setAuditSearch] = useState('')
  const [auditTableFilter, setAuditTableFilter] = useState('ALL')
  const [auditSortField, setAuditSortField] = useState<AuditSortField>('action_at')
  const [auditSortAsc, setAuditSortAsc] = useState(false)

  const [blockModal, setBlockModal] = useState<{
    isOpen: boolean
    user: UserRecord | null
    action: 'block' | 'unblock'
    reason: string
    submitting: boolean
    error: string | null
  }>({
    isOpen: false,
    user: null,
    action: 'block',
    reason: '',
    submitting: false,
    error: null,
  })

  // Group rights catalog by module
  const groupedCatalog = catalog.reduce<Record<string, typeof catalog>>((acc, item) => {
    acc[item.module_code] = acc[item.module_code] || []
    acc[item.module_code].push(item)
    return acc
  }, {})

  const moduleNames: Record<string, string> = {
    customer: 'Customer Management',
    product: 'Product Catalog & Pricing',
    hr: 'Human Resources & Payroll',
    sales: 'Sales Orders & Invoicing',
    payment: 'Payment & Receipts',
    reports: 'Operational Analytics & Reports',
  }

  function handleOpenPermissionsModal(u: UserRecord) {
    if (u.status !== 'active') {
      setFeedback({
        type: 'err',
        text: `Cannot edit permissions: User account is ${u.status.toUpperCase()}. Please approve the user first.`,
      })
      return
    }
    setModalUser(u)
    setModalRights(userRightsMap[u.id] ?? [])
    setFeedback(null)
  }

  function handleCloseModal() {
    setModalUser(null)
    setModalRights([])
  }

  function toggleSingleRight(code: string) {
    setModalRights((prev) =>
      prev.includes(code) ? prev.filter((r) => r !== code) : [...prev, code]
    )
  }

  function toggleSubsystem(moduleCode: string) {
    const moduleItems = groupedCatalog[moduleCode] || []
    const moduleCodes = moduleItems.map((i) => i.right_code)
    const allChecked = moduleCodes.every((c) => modalRights.includes(c))

    if (allChecked) {
      // Uncheck all in this subsystem
      setModalRights((prev) => prev.filter((r) => !moduleCodes.includes(r)))
    } else {
      // Check all in this subsystem
      setModalRights((prev) => Array.from(new Set([...prev, ...moduleCodes])))
    }
  }

  function handleCheckAllGlobal() {
    const allCodes = catalog.map((c) => c.right_code)
    const isAllSelected = allCodes.every((c) => modalRights.includes(c))
    if (isAllSelected) {
      setModalRights([])
    } else {
      setModalRights(allCodes)
    }
  }

  function handleSavePermissions() {
    if (!modalUser) return
    setFeedback(null)
    startTransition(async () => {
      const res = await setUserRightsAction({ userId: modalUser.id, rights: modalRights })
      if (res.success) {
        setFeedback({
          type: 'ok',
          text: `Permissions updated successfully for ${modalUser.email} (${modalRights.length} rights granted).`,
        })
        handleCloseModal()
        router.refresh()
      } else {
        setFeedback({ type: 'err', text: res.error || 'Failed to save permissions.' })
      }
    })
  }

  function handleApprove(userId: string) {
    setFeedback(null)
    startTransition(async () => {
      const res = await approveUserAction({ userId })
      if (res.success) {
        setFeedback({ type: 'ok', text: res.message || 'User approved and activated.' })
        router.refresh()
      } else {
        setFeedback({ type: 'err', text: res.error || 'Failed to approve user.' })
      }
    })
  }

  function openBlockModal(user: UserRecord, action: 'block' | 'unblock') {
    if (currentUserId && user.id === currentUserId) {
      setFeedback({
        type: 'err',
        text: 'Self-blocking is prohibited. You cannot block your own account.',
      })
      return
    }

    setBlockModal({
      isOpen: true,
      user,
      action,
      reason: '',
      submitting: false,
      error: null,
    })
  }

  async function handleConfirmBlockAction() {
    if (!blockModal.user) return
    setBlockModal((prev) => ({ ...prev, submitting: true, error: null }))

    const res = await setUserBlockStatusAction({
      userId: blockModal.user.id,
      isBlocked: blockModal.action === 'block',
      reason: blockModal.reason.trim() || undefined,
    })

    if (res.success) {
      setFeedback({
        type: 'ok',
        text: res.message || `User account successfully ${blockModal.action === 'block' ? 'blocked' : 'unblocked'}.`,
      })
      setBlockModal({
        isOpen: false,
        user: null,
        action: 'block',
        reason: '',
        submitting: false,
        error: null,
      })
      router.refresh()
    } else {
      setBlockModal((prev) => ({
        ...prev,
        submitting: false,
        error: res.error || 'Failed to update user block status.',
      }))
    }
  }

  function handleRoleChange(userId: string, role: 'user' | 'admin' | 'superadmin') {
    setFeedback(null)
    startTransition(async () => {
      const res = await setUserRoleAction({ userId, role })
      if (res.success) {
        setFeedback({ type: 'ok', text: `System role updated to ${role.toUpperCase()}.` })
        router.refresh()
      } else {
        setFeedback({ type: 'err', text: res.error || 'Failed to update role.' })
      }
    })
  }

  // Filter and sort users
  const filteredUsers = useMemo(() => {
    const filtered = users.filter((u) => {
      const matchesStatus = statusFilter === 'all' || u.status === statusFilter
      const term = searchTerm.toLowerCase()
      const matchesSearch =
        !term ||
        u.email.toLowerCase().includes(term) ||
        (u.firstname && u.firstname.toLowerCase().includes(term)) ||
        (u.lastname && u.lastname.toLowerCase().includes(term))
      return matchesStatus && matchesSearch
    })

    return [...filtered].sort((a, b) => {
      let valA: string | number = ''
      let valB: string | number = ''

      if (userSortField === 'account') {
        valA = `${a.firstname ?? ''} ${a.lastname ?? ''} ${a.email}`.toLowerCase().trim()
        valB = `${b.firstname ?? ''} ${b.lastname ?? ''} ${b.email}`.toLowerCase().trim()
      } else if (userSortField === 'status') {
        valA = a.status
        valB = b.status
      } else if (userSortField === 'role') {
        valA = a.role
        valB = b.role
      } else if (userSortField === 'created_at') {
        valA = new Date(a.created_at).getTime()
        valB = new Date(b.created_at).getTime()
      }

      if (valA < valB) return userSortAsc ? -1 : 1
      if (valA > valB) return userSortAsc ? 1 : -1
      return 0
    })
  }, [users, statusFilter, searchTerm, userSortField, userSortAsc])

  function handleUserSort(field: UserSortField) {
    if (userSortField === field) {
      setUserSortAsc(!userSortAsc)
    } else {
      setUserSortField(field)
      setUserSortAsc(true)
    }
  }

  function handleAuditSort(field: AuditSortField) {
    if (auditSortField === field) {
      setAuditSortAsc(!auditSortAsc)
    } else {
      setAuditSortField(field)
      setAuditSortAsc(field !== 'action_at')
    }
  }

  const auditTables = useMemo(() => {
    if (!auditLogs) return []
    return Array.from(new Set(auditLogs.map((l) => String(l.table_name || '')).filter(Boolean))).sort()
  }, [auditLogs])

  const sortedAuditLogs = useMemo(() => {
    if (!auditLogs) return []
    const term = auditSearch.trim().toLowerCase()
    const filtered = auditLogs.filter((log) => {
      if (auditTableFilter !== 'ALL' && log.table_name !== auditTableFilter) return false
      if (!term) return true
      return (
        String(log.action_by || '').toLowerCase().includes(term) ||
        String(log.table_name || '').toLowerCase().includes(term) ||
        String(log.action || '').toLowerCase().includes(term) ||
        String(log.record_key || log.record_id || '').toLowerCase().includes(term)
      )
    })

    return [...filtered].sort((a, b) => {
      let valA: string | number = ''
      let valB: string | number = ''

      if (auditSortField === 'action_at') {
        valA = new Date(a.action_at || 0).getTime()
        valB = new Date(b.action_at || 0).getTime()
      } else if (auditSortField === 'action_by') {
        valA = String(a.action_by || '').toLowerCase()
        valB = String(b.action_by || '').toLowerCase()
      } else if (auditSortField === 'action') {
        valA = String(a.action || '').toLowerCase()
        valB = String(b.action || '').toLowerCase()
      } else if (auditSortField === 'table_name') {
        valA = String(a.table_name || '').toLowerCase()
        valB = String(b.table_name || '').toLowerCase()
      } else if (auditSortField === 'record_key') {
        valA = String(a.record_key || a.record_id || '').toLowerCase()
        valB = String(b.record_key || b.record_id || '').toLowerCase()
      }

      if (valA < valB) return auditSortAsc ? -1 : 1
      if (valA > valB) return auditSortAsc ? 1 : -1
      return 0
    })
  }, [auditLogs, auditSearch, auditTableFilter, auditSortField, auditSortAsc])

  const countActive = users.filter((u) => u.status === 'active').length
  const countPending = users.filter((u) => u.status === 'pending').length
  const countBlocked = users.filter((u) => u.status === 'blocked').length

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-lg p-5 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary-green dark:text-leaf-green" />
            <h1 className="text-xl sm:text-2xl font-bold text-charcoal-text dark:text-dark-text tracking-tight">
              User Management & Access Control
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted-text dark:text-dark-muted mt-1 max-w-3xl">
            Approve pending user accounts, manage blocking, and configure granular subsystem permissions via hierarchical access control.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-center">
          <span className="text-xs px-2.5 py-1 rounded-full font-mono font-semibold bg-emerald-100 text-primary-green dark:bg-emerald-950/40 dark:text-leaf-green border border-leaf-green/30">
            Current Tier: {currentRole.toUpperCase()}
          </span>
        </div>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`p-3.5 rounded-lg text-sm border flex items-center gap-2.5 transition ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-leaf-green/40 text-primary-green dark:text-leaf-green'
              : 'bg-red-50 dark:bg-red-950/30 border-maroon/40 text-maroon dark:text-red-300'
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

      {/* Sub-Tabs Navigation (Users, Access Requests with pending badge, and Superadmin Audit Trail) */}
      <div className="flex items-center gap-2 border-b border-gray-200 dark:border-dark-border overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveSubTab('users')}
          className={`px-4 py-2 text-xs font-bold border-b-2 transition inline-flex items-center gap-1.5 whitespace-nowrap ${
            activeSubTab === 'users'
              ? 'border-banana-gold text-primary-green dark:text-leaf-green bg-white dark:bg-dark-surface rounded-t-md'
              : 'border-transparent text-muted-text dark:text-dark-muted hover:text-charcoal-text dark:hover:text-dark-text'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>User Accounts &amp; RBAC ({users.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('requests')}
          className={`px-4 py-2 text-xs font-bold border-b-2 transition inline-flex items-center gap-1.5 whitespace-nowrap ${
            activeSubTab === 'requests'
              ? 'border-banana-gold text-primary-green dark:text-leaf-green bg-white dark:bg-dark-surface rounded-t-md'
              : 'border-transparent text-muted-text dark:text-dark-muted hover:text-charcoal-text dark:hover:text-dark-text'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Requests</span>
          {pendingRequestCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#E8B923] text-[#1C2A1E]">
              {pendingRequestCount}
            </span>
          )}
        </button>

        {isSuperadmin && (
          <button
            type="button"
            onClick={() => setActiveSubTab('audit')}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeSubTab === 'audit'
                ? 'border-banana-gold text-primary-green dark:text-leaf-green bg-white dark:bg-dark-surface rounded-t-md'
                : 'border-transparent text-muted-text dark:text-dark-muted hover:text-charcoal-text dark:hover:text-dark-text'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>System Audit Trail ({auditLogs?.length ?? 0})</span>
          </button>
        )}
      </div>

      {activeSubTab === 'users' && (
        <>
          {/* Filter Tabs and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-dark-surface p-3 rounded-lg border border-gray-200 dark:border-dark-border shadow-sm">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition ${
              statusFilter === 'all'
                ? 'bg-primary-green text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-border'
            }`}
          >
            All Accounts ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('active')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition flex items-center gap-1.5 ${
              statusFilter === 'active'
                ? 'bg-leaf-green text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-border'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Active ({countActive})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('pending')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition flex items-center gap-1.5 ${
              statusFilter === 'pending'
                ? 'bg-banana-gold text-charcoal-text font-semibold shadow-sm'
                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-border'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            Pending ({countPending})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('blocked')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition flex items-center gap-1.5 ${
              statusFilter === 'blocked'
                ? 'bg-maroon text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-border'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-rose-400" />
            Blocked ({countBlocked})
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search email or name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:outline-none focus:ring-1 focus:ring-primary-green"
          />
        </div>
      </div>

      {/* User Accounts Table */}
      <div className="overflow-x-auto border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF7F0] dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border uppercase text-muted-text dark:text-dark-muted font-semibold tracking-wider select-none">
            <tr>
              <th
                onClick={() => handleUserSort('account')}
                className="p-3 cursor-pointer hover:text-primary-green transition"
              >
                <div className="flex items-center gap-1.5">
                  <span>User Account</span>
                  <SortChevron active={userSortField === 'account'} ascending={userSortAsc} />
                </div>
              </th>
              <th
                onClick={() => handleUserSort('status')}
                className="p-3 cursor-pointer hover:text-primary-green transition"
              >
                <div className="flex items-center gap-1.5">
                  <span>Status</span>
                  <SortChevron active={userSortField === 'status'} ascending={userSortAsc} />
                </div>
              </th>
              <th
                onClick={() => handleUserSort('role')}
                className="p-3 cursor-pointer hover:text-primary-green transition"
              >
                <div className="flex items-center gap-1.5">
                  <span>System Role</span>
                  <SortChevron active={userSortField === 'role'} ascending={userSortAsc} />
                </div>
              </th>
              <th
                onClick={() => handleUserSort('created_at')}
                className="p-3 cursor-pointer hover:text-primary-green transition"
              >
                <div className="flex items-center gap-1.5">
                  <span>Audit Stamp</span>
                  <SortChevron active={userSortField === 'created_at'} ascending={userSortAsc} />
                </div>
              </th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-gray-400 dark:text-dark-muted">
                  No user accounts match the current filter criteria.
                </td>
              </tr>
            ) : (
              filteredUsers.map((u) => {
                const isBlocked = u.status === 'blocked'
                const isPendingUser = u.status === 'pending'
                const isCurrentUser = Boolean(currentUserId && u.id === currentUserId)

                return (
                  <tr
                    key={u.id}
                    className={`transition ${
                      isBlocked
                        ? 'bg-rose-50/30 dark:bg-rose-950/10'
                        : isPendingUser
                        ? 'bg-amber-50/30 dark:bg-amber-950/10'
                        : 'hover:bg-gray-50/80 dark:hover:bg-dark-border/40'
                    }`}
                  >
                    <td className="p-3">
                      <div className="font-semibold text-charcoal-text dark:text-dark-text inline-flex items-center gap-1.5">
                        <span>
                          {u.firstname || u.lastname
                            ? `${u.firstname ?? ''} ${u.lastname ?? ''}`.trim()
                            : 'No Name Provided'}
                        </span>
                        {isCurrentUser && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-primary-green/10 text-primary-green dark:text-leaf-green border border-leaf-green/30">
                            You
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-muted-text dark:text-dark-muted">
                        {u.email}
                      </div>
                    </td>

                    <td className="p-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-wide ${
                          u.status === 'active'
                            ? 'badge-active'
                            : u.status === 'pending'
                            ? 'badge-pending'
                            : 'badge-blocked'
                        }`}
                      >
                        {u.status === 'active' && 'Active'}
                        {u.status === 'pending' && 'Pending'}
                        {u.status === 'blocked' && 'Blocked'}
                      </span>
                    </td>

                    <td className="p-3">
                      {isSuperadmin ? (
                        <select
                          disabled={isPending}
                          value={u.role}
                          onChange={(e) =>
                            handleRoleChange(u.id, e.target.value as 'user' | 'admin' | 'superadmin')
                          }
                          className="p-1 border border-gray-300 dark:border-dark-border rounded text-xs font-mono bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-primary-green"
                          aria-label={`Role for ${u.email}`}
                        >
                          <option value="user">user (Standard)</option>
                          <option value="admin">admin (Operations)</option>
                          <option value="superadmin">superadmin (Governance)</option>
                        </select>
                      ) : (
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-gray-100 dark:bg-dark-border text-gray-700 dark:text-gray-300">
                          {u.role}
                        </span>
                      )}
                    </td>

                    <td className="p-3 font-mono text-[11px] text-muted-text dark:text-dark-muted whitespace-nowrap">
                      {new Date(u.created_at).toLocaleString()}
                    </td>

                    <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                      {/* Approve Button for pending accounts */}
                      {isPendingUser && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleApprove(u.id)}
                          className="px-2.5 py-1 bg-primary-green text-white rounded text-xs font-medium hover:bg-primary-hover disabled:opacity-50 transition shadow-sm inline-flex items-center gap-1"
                          title="Approve user registration"
                        >
                          <UserCheck className="w-3 h-3" />
                          <span>Approve</span>
                        </button>
                      )}

                      {/* Block / Unblock User Button */}
                      <button
                        type="button"
                        disabled={
                          isPending ||
                          isCurrentUser ||
                          (u.role === 'superadmin' && !isSuperadmin)
                        }
                        onClick={() => openBlockModal(u, isBlocked ? 'unblock' : 'block')}
                        className={`px-2.5 py-1 rounded text-xs font-medium transition inline-flex items-center gap-1 ${
                          isBlocked
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-leaf-green hover:bg-emerald-200 border border-leaf-green/40'
                            : 'bg-red-50 dark:bg-red-950/40 text-maroon hover:bg-red-100 dark:hover:bg-red-900/50 border border-maroon/30'
                        } disabled:opacity-40 disabled:cursor-not-allowed`}
                        title={
                          isCurrentUser
                            ? 'You cannot block your own account'
                            : isBlocked
                            ? 'Unblock user account to restore access'
                            : 'Block user account from authenticating or running queries'
                        }
                      >
                        {isBlocked ? (
                          <>
                            <Unlock className="w-3 h-3" /> Unblock
                          </>
                        ) : (
                          <>
                            <Lock className="w-3 h-3" /> Block
                          </>
                        )}
                      </button>

                      {/* Edit Access Permissions Modal Button (Only for APPROVED users) */}
                      <button
                        type="button"
                        disabled={isPending || u.status !== 'active'}
                        onClick={() => handleOpenPermissionsModal(u)}
                        className="px-2.5 py-1 bg-[#FAF7F0] hover:bg-gray-100 dark:bg-dark-bg dark:hover:bg-dark-border border border-gray-300 dark:border-dark-border text-charcoal-text dark:text-dark-text rounded text-xs font-medium transition inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
                        title={
                          u.status === 'active'
                            ? 'Configure subsystem permissions'
                            : 'User must be approved first'
                        }
                      >
                        <KeyRound className="w-3 h-3 text-leaf-green" />
                        <span>Edit Access</span>
                      </button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
        </>
      )}

      {/* Permissions Modal with Hierarchical Checkbox Tree */}
      {modalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-text/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-gray-200 dark:border-dark-border flex items-center justify-between bg-[#FAF7F0] dark:bg-dark-bg">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-primary-green dark:text-leaf-green" />
                  <h2 className="text-base sm:text-lg font-bold text-charcoal-text dark:text-dark-text">
                    Edit Access Permissions: {modalUser.firstname ?? ''} {modalUser.lastname ?? ''}
                  </h2>
                </div>
                <div className="text-xs text-muted-text dark:text-dark-muted font-mono">
                  {modalUser.email} • Role: <strong className="uppercase text-leaf-green">{modalUser.role}</strong>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {isSuperadmin && (
                  <button
                    type="button"
                    onClick={handleCheckAllGlobal}
                    className="px-3 py-1.5 bg-leaf-green text-white rounded text-xs font-semibold hover:bg-emerald-700 transition shadow-sm"
                  >
                    {modalRights.length === catalog.length ? 'Uncheck All Rights' : 'Check All Rights'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="p-1 rounded-lg text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white transition"
                  title="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
              <div className="text-xs text-muted-text dark:text-dark-muted">
                Checking a subsystem header automatically checks or unchecks all rights within that department.
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Object.entries(groupedCatalog).map(([modCode, items]) => {
                  const moduleCodes = items.map((i) => i.right_code)
                  const checkedCount = items.filter((i) => modalRights.includes(i.right_code)).length
                  const isAllModuleChecked = checkedCount === items.length
                  const isPartial = checkedCount > 0 && !isAllModuleChecked

                  return (
                    <div
                      key={modCode}
                      className="p-4 border border-gray-200 dark:border-dark-border rounded-lg bg-gray-50/50 dark:bg-dark-bg/50 space-y-3"
                    >
                      {/* Master Subsystem Checkbox Header */}
                      <div className="flex items-center justify-between border-b border-gray-200 dark:border-dark-border pb-2">
                        <label className="flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={isAllModuleChecked}
                            ref={(el) => {
                              if (el) el.indeterminate = isPartial
                            }}
                            onChange={() => toggleSubsystem(modCode)}
                            className="rounded text-primary-green focus:ring-primary-green w-4 h-4 cursor-pointer"
                          />
                          <span className="font-bold text-xs uppercase tracking-wide text-primary-green dark:text-leaf-green">
                            {moduleNames[modCode] || modCode}
                          </span>
                        </label>
                        <span className="text-[11px] font-mono text-muted-text">
                          {checkedCount}/{items.length}
                        </span>
                      </div>

                      {/* Individual Subsystem Rights */}
                      <div className="space-y-1.5 pl-6">
                        {items.map((item) => {
                          const isChecked = modalRights.includes(item.right_code)
                          return (
                            <label
                              key={item.right_code}
                              className={`flex items-start gap-2 p-1.5 rounded text-xs cursor-pointer transition ${
                                isChecked
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-charcoal-text dark:text-dark-text font-medium'
                                  : 'hover:bg-gray-100 dark:hover:bg-dark-border text-gray-700 dark:text-gray-300'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSingleRight(item.right_code)}
                                className="mt-0.5 rounded text-primary-green focus:ring-primary-green"
                              />
                              <div className="leading-tight">
                                <span className="font-mono text-[11px] font-bold block text-primary-green dark:text-leaf-green">
                                  {item.right_code}
                                </span>
                                <span className="text-[11px] text-muted-text dark:text-dark-muted">
                                  {item.description}
                                </span>
                              </div>
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg flex items-center justify-between">
              <span className="text-xs font-mono text-muted-text">
                Total Rights Granted: <strong>{modalRights.length}</strong> / {catalog.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 border border-gray-300 dark:border-dark-border text-xs font-semibold rounded-lg hover:bg-gray-100 dark:hover:bg-dark-border transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleSavePermissions}
                  className="px-4 py-2 bg-primary-green hover:bg-primary-hover text-white text-xs font-bold rounded-lg transition shadow-sm disabled:opacity-50"
                >
                  {isPending ? 'Saving...' : 'Save Permissions'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Block / Unblock User Confirmation Modal */}
      {blockModal.isOpen && blockModal.user && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        >
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div
              className={`p-4 border-b flex items-center justify-between ${
                blockModal.action === 'block'
                  ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/50'
                  : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {blockModal.action === 'block' ? (
                  <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-900/50 text-maroon dark:text-red-300 flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                ) : (
                  <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-leaf-green dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <Unlock className="w-4 h-4" />
                  </div>
                )}
                <div>
                  <h3 className="text-sm font-bold text-charcoal-text dark:text-dark-text">
                    {blockModal.action === 'block' ? 'Block User Account' : 'Unblock User Account'}
                  </h3>
                  <p className="text-[11px] text-muted-text dark:text-dark-muted">
                    {blockModal.action === 'block'
                      ? 'Immediately suspend login and ERP system access'
                      : 'Restore account authentication and privileges'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBlockModal((prev) => ({ ...prev, isOpen: false }))}
                className="p-1 rounded-md text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 text-xs">
              {blockModal.error && (
                <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-maroon/40 rounded text-maroon dark:text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{blockModal.error}</span>
                </div>
              )}

              {/* User Identity Details Card */}
              <div className="p-3 bg-gray-50 dark:bg-dark-bg/60 border border-gray-200 dark:border-dark-border rounded-lg space-y-1">
                <div className="text-xs font-bold text-charcoal-text dark:text-dark-text">
                  {blockModal.user.firstname} {blockModal.user.lastname}
                </div>
                <div className="text-muted-text font-mono text-[11px]">
                  {blockModal.user.email}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-[10px] uppercase font-bold text-muted-text">Role:</span>
                  <span className="font-semibold text-primary-green dark:text-leaf-green">
                    {blockModal.user.role.toUpperCase()}
                  </span>
                  <span className="text-[10px] uppercase font-bold text-muted-text ml-2">Current Status:</span>
                  <span className="font-semibold text-gray-700 dark:text-gray-300">
                    {blockModal.user.status}
                  </span>
                </div>
              </div>

              {blockModal.action === 'block' ? (
                <>
                  <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                    Are you sure you want to block this user? Once blocked, their active session will be invalidated and they will be denied login and RLS queries across all subsystems.
                  </p>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-200">
                      Reason for blocking <span className="text-muted-text font-normal">(optional)</span>
                    </label>
                    <textarea
                      value={blockModal.reason}
                      onChange={(e) =>
                        setBlockModal((prev) => ({ ...prev, reason: e.target.value }))
                      }
                      placeholder="e.g. Employee separation, compliance review, temporary suspension, suspicious login..."
                      rows={3}
                      className="w-full p-2 border border-gray-300 dark:border-dark-border rounded text-xs bg-white dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:ring-1 focus:ring-maroon focus:border-maroon"
                    />
                  </div>
                </>
              ) : (
                <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                  Are you sure you want to unblock this user? This will restore their active status and permit immediate login with their previously assigned rights and role.
                </p>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setBlockModal((prev) => ({ ...prev, isOpen: false }))}
                disabled={blockModal.submitting}
                className="px-3 py-1.5 border border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300 text-xs font-medium rounded hover:bg-gray-100 dark:hover:bg-dark-border transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmBlockAction}
                disabled={blockModal.submitting}
                className={`px-4 py-1.5 text-white text-xs font-bold rounded transition shadow-sm flex items-center gap-1.5 ${
                  blockModal.action === 'block'
                    ? 'bg-maroon hover:bg-[#601925]'
                    : 'bg-primary-green hover:bg-primary-hover'
                }`}
              >
                {blockModal.submitting ? (
                  <span>Processing...</span>
                ) : blockModal.action === 'block' ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Confirm & Block User</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Confirm & Reactivate</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* System Audit Log Trail Sub-Tab (Superadmin Only) */}
      {isSuperadmin && activeSubTab === 'audit' && (
        <div className="border border-gray-200 dark:border-dark-border rounded-lg bg-white dark:bg-dark-surface shadow-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 dark:border-dark-border pb-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary-green dark:text-leaf-green" />
              <h2 className="text-sm font-bold text-charcoal-text dark:text-dark-text">
                System Administration Audit Trail
              </h2>
              <span className="text-[11px] font-mono text-muted-text dark:text-dark-muted">
                ({sortedAuditLogs.length} entries)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={auditTableFilter}
                onChange={(e) => setAuditTableFilter(e.target.value)}
                className="p-1.5 text-xs rounded-md border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text"
                aria-label="Filter audit logs by table"
              >
                <option value="ALL">All Tables</option>
                {auditTables.map((tbl) => (
                  <option key={tbl} value={tbl}>
                    {tbl}
                  </option>
                ))}
              </select>

              <div className="relative w-full sm:w-60">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search executor, table, key..."
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-charcoal-text dark:text-dark-text focus:outline-none focus:ring-1 focus:ring-primary-green"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF7F0] dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border uppercase text-muted-text dark:text-dark-muted font-semibold select-none">
                <tr>
                  <th
                    onClick={() => handleAuditSort('action_at')}
                    className="p-2.5 cursor-pointer hover:text-primary-green transition"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Timestamp</span>
                      <SortChevron active={auditSortField === 'action_at'} ascending={auditSortAsc} />
                    </div>
                  </th>
                  <th
                    onClick={() => handleAuditSort('action_by')}
                    className="p-2.5 cursor-pointer hover:text-primary-green transition"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Executor</span>
                      <SortChevron active={auditSortField === 'action_by'} ascending={auditSortAsc} />
                    </div>
                  </th>
                  <th
                    onClick={() => handleAuditSort('action')}
                    className="p-2.5 cursor-pointer hover:text-primary-green transition"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Action</span>
                      <SortChevron active={auditSortField === 'action'} ascending={auditSortAsc} />
                    </div>
                  </th>
                  <th
                    onClick={() => handleAuditSort('table_name')}
                    className="p-2.5 cursor-pointer hover:text-primary-green transition"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Table</span>
                      <SortChevron active={auditSortField === 'table_name'} ascending={auditSortAsc} />
                    </div>
                  </th>
                  <th
                    onClick={() => handleAuditSort('record_key')}
                    className="p-2.5 cursor-pointer hover:text-primary-green transition"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Target Key</span>
                      <SortChevron active={auditSortField === 'record_key'} ascending={auditSortAsc} />
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-dark-border font-mono text-[11px]">
                {sortedAuditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-muted-text dark:text-dark-muted font-sans">
                      No audit log entries match your filter criteria.
                    </td>
                  </tr>
                ) : (
                  sortedAuditLogs.map((log, idx) => (
                    <tr key={log.audit_id || log.id || idx} className="hover:bg-gray-50/50 dark:hover:bg-dark-border/30">
                      <td className="p-2.5 text-muted-text dark:text-dark-muted whitespace-nowrap">
                        {new Date(log.action_at).toLocaleString()}
                      </td>
                      <td className="p-2.5 font-semibold text-leaf-green">{log.action_by}</td>
                      <td className="p-2.5">
                        <span
                          className={`px-1.5 py-0.5 rounded font-semibold ${
                            log.action === 'DELETE'
                              ? 'badge-inactive'
                              : log.action === 'RESTORE'
                              ? 'badge-pending'
                              : 'bg-gray-100 dark:bg-dark-border text-charcoal-text dark:text-dark-text'
                          }`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="p-2.5 text-charcoal-text dark:text-dark-text">{log.table_name}</td>
                      <td className="p-2.5 text-gray-500 dark:text-dark-muted">{log.record_key || log.record_id || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Role Access Requests Tab */}
      {activeSubTab === 'requests' && (
        <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-lg shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#FAF7F0] dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border text-[11px] uppercase tracking-wider text-muted-text dark:text-dark-muted">
                <tr>
                  <th className="p-3">Requester</th>
                  <th className="p-3">Requested Roles</th>
                  <th className="p-3">Reason</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Submitted</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                {roleRequests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-muted-text dark:text-dark-muted">
                      No access requests found.
                    </td>
                  </tr>
                ) : (
                  roleRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-gray-50/50 dark:hover:bg-dark-border/20">
                      <td className="p-3">
                        <div className="font-bold text-charcoal-text dark:text-dark-text">
                          {[req.requester?.firstname, req.requester?.lastname].filter(Boolean).join(' ') || 'User'}
                        </div>
                        <div className="text-[11px] font-mono text-muted-text dark:text-dark-muted">
                          {req.requester?.email ?? req.user_id}
                        </div>
                        <span className="text-[10px] uppercase font-semibold text-amber-700">
                          Account: {req.requester?.status ?? 'unknown'}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1">
                          {(req.requested_roles ?? []).map((rk) => (
                            <span
                              key={rk}
                              className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/30 border border-leaf-green/30 font-mono text-[10px] font-bold text-primary-green dark:text-leaf-green"
                            >
                              {rk}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="p-3 max-w-xs text-muted-text dark:text-dark-muted">{req.reason}</td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            req.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : req.status === 'rejected'
                              ? 'bg-red-100 text-maroon'
                              : req.status === 'cancelled'
                              ? 'bg-gray-200 text-gray-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {req.status}
                        </span>
                      </td>
                      <td className="p-3 text-muted-text dark:text-dark-muted whitespace-nowrap">
                        {new Date(req.created_at).toLocaleString()}
                      </td>
                      <td className="p-3 text-right">
                        {req.status === 'pending' ? (
                          <button
                            type="button"
                            onClick={() => openReviewDialog(req)}
                            className="px-3 py-1.5 bg-primary-green hover:bg-leaf-green text-white text-[11px] font-bold rounded transition shadow-sm"
                          >
                            Review &amp; Apply Preset
                          </button>
                        ) : (
                          <span className="text-[11px] text-muted-text">{req.decision_note || '—'}</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Review Access Request Modal (auto-checks matching preset rights) */}
      {reviewRequest && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-dark-surface border border-gray-200 dark:border-dark-border rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-modal overflow-hidden">
            <div className="p-4 border-b border-gray-200 dark:border-dark-border flex items-center justify-between bg-[#FAF7F0] dark:bg-dark-bg">
              <div>
                <h3 className="text-sm font-bold text-charcoal-text dark:text-dark-text">
                  Review Access Request — {reviewRequest.requester?.email}
                </h3>
                <p className="text-[11px] text-muted-text dark:text-dark-muted">
                  Requested: {(reviewRequest.requested_roles ?? []).join(', ')} (preset permissions pre-checked)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewRequest(null)}
                className="p-1 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4 text-xs">
              <div className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-dark-bg border border-gray-200 dark:border-dark-border">
                <span className="font-bold block mb-1">Requester Reason:</span>
                <p className="text-muted-text dark:text-dark-muted">{reviewRequest.reason}</p>
              </div>

              {reviewRequest.requester?.status === 'pending' && (
                <label className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-300 text-amber-900 dark:text-amber-200 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reviewActivatePending}
                    onChange={(e) => setReviewActivatePending(e.target.checked)}
                    className="rounded text-primary-green"
                  />
                  <span>Activate pending user account upon approval</span>
                </label>
              )}

              <div className="space-y-3">
                <div className="font-bold text-charcoal-text dark:text-dark-text">
                  Permissions to Grant ({reviewRights.length} selected)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {Object.entries(groupedCatalog).map(([mod, items]) => (
                    <div
                      key={mod}
                      className="p-3 rounded-lg border border-gray-200 dark:border-dark-border space-y-1.5"
                    >
                      <div className="font-bold text-[11px] uppercase text-primary-green dark:text-leaf-green">
                        {moduleNames[mod] ?? mod}
                      </div>
                      {items.map((item) => {
                        const checked = reviewRights.includes(item.right_code)
                        return (
                          <label key={item.right_code} className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setReviewRights((prev) =>
                                  prev.includes(item.right_code)
                                    ? prev.filter((r) => r !== item.right_code)
                                    : [...prev, item.right_code]
                                )
                              }
                              className="rounded text-primary-green"
                            />
                            <span className="font-mono text-[11px]">{item.right_code}</span>
                          </label>
                        )
                      })}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Reviewer Note (optional)</label>
                <input
                  type="text"
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Optional note for requester..."
                  className="w-full p-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg"
                />
              </div>
            </div>

            <div className="p-4 border-t border-gray-200 dark:border-dark-border flex items-center justify-end gap-2 bg-[#FAF7F0] dark:bg-dark-bg">
              <button
                type="button"
                disabled={reviewSubmitting}
                onClick={() => handleReviewDecision('rejected')}
                className="px-3.5 py-1.5 border border-maroon text-maroon hover:bg-red-50 rounded-lg text-xs font-bold disabled:opacity-50"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={reviewSubmitting}
                onClick={() => handleReviewDecision('approved')}
                className="px-4 py-1.5 bg-primary-green hover:bg-leaf-green text-white rounded-lg text-xs font-bold disabled:opacity-50"
              >
                {reviewSubmitting ? 'Saving...' : 'Approve & Grant Rights'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
