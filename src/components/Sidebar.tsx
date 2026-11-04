'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  Users,
  Building2,
  Briefcase,
  History,
  Package,
  Tag,
  PlusCircle,
  ShoppingCart,
  Receipt,
  FileText,
  ShieldCheck,
  Settings,
  ChevronRight,
  ChevronLeft,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { useState, useEffect } from 'react'

export interface NavSubItem {
  label: string
  href: string
  icon?: React.ComponentType<{ className?: string }>
  requiredAnyRights?: string[]
  adminOnly?: boolean
  superadminOnly?: boolean
}

export interface NavSubsystem {
  id: string
  title: string
  items: NavSubItem[]
}

export const SUBSYSTEM_NAVIGATION: NavSubsystem[] = [
  {
    id: 'overview',
    title: 'Workspace',
    items: [
      { label: 'Executive Overview', href: '/dashboard', icon: LayoutDashboard },
    ],
  },
  {
    id: 'customer',
    title: 'Customer Management',
    items: [
      {
        label: 'Customers Directory',
        href: '/dashboard/customer',
        icon: Users,
        requiredAnyRights: ['CUST_VIEW', 'CUST_ADD', 'CUST_EDIT', 'CUST_DEL'],
      },
    ],
  },
  {
    id: 'hr',
    title: 'Human Resources',
    items: [
      {
        label: 'Employee Directory',
        href: '/dashboard/hr/employees',
        icon: Users,
        requiredAnyRights: ['EMP_VIEW', 'EMP_ADD', 'EMP_EDIT', 'EMP_DEL'],
      },
      {
        label: 'Departments',
        href: '/dashboard/hr/departments',
        icon: Building2,
        requiredAnyRights: ['DEPT_VIEW', 'DEPT_ADD', 'DEPT_EDIT', 'DEPT_DEL'],
      },
      {
        label: 'Job Roles',
        href: '/dashboard/hr/jobs',
        icon: Briefcase,
        requiredAnyRights: ['JOB_VIEW', 'JOB_ADD', 'JOB_EDIT', 'JOB_DEL'],
      },
      {
        label: 'Career & Salary History',
        href: '/dashboard/hr/history',
        icon: History,
        requiredAnyRights: ['JHIST_VIEW', 'JHIST_ADD', 'JHIST_EDIT', 'JHIST_DEL'],
      },
    ],
  },
  {
    id: 'product',
    title: 'Product & Pricing',
    items: [
      {
        label: 'Product Catalog',
        href: '/dashboard/product/catalog',
        icon: Package,
        requiredAnyRights: ['PROD_VIEW', 'PROD_ADD', 'PROD_EDIT', 'PROD_DEL'],
      },
    ],
  },
  {
    id: 'sales',
    title: 'Sales & Billing',
    items: [
      {
        label: 'Sales Orders',
        href: '/dashboard/sales/orders',
        icon: ShoppingCart,
        requiredAnyRights: ['SALE_VIEW', 'SALE_ADD', 'SALE_EDIT', 'SALE_DEL'],
      },
      {
        label: 'Official Receipts',
        href: '/dashboard/sales/payments',
        icon: Receipt,
        requiredAnyRights: ['PAY_VIEW', 'PAY_ADD', 'PAY_EDIT', 'PAY_DEL'],
      },
    ],
  },
  {
    id: 'reports',
    title: 'Analytics & Reports',
    items: [
      {
        label: 'Operational Reports',
        href: '/dashboard/reports',
        icon: FileText,
        requiredAnyRights: [
          'REP_TOPCUST',
          'REP_PRODMASTER',
          'REP_TOPPROD',
          'REP_ACTEMP',
          'REP_ALLEMP',
          'REP_JOBHIST',
          'REP_TOPSALES',
        ],
      },
    ],
  },
  {
    id: 'admin',
    title: 'System Governance',
    items: [
      {
        label: 'User RBAC & Audit Trail',
        href: '/dashboard/admin/rights',
        icon: ShieldCheck,
        adminOnly: true,
      },
    ],
  },
  {
    id: 'preferences',
    title: 'Preferences',
    items: [
      {
        label: 'Application Settings',
        href: '/dashboard/settings',
        icon: Settings,
      },
    ],
  },
]

interface SidebarProps {
  effectiveRole: string
  rights: string[]
  accountStatus?: string
  mobileOpen?: boolean
  onCloseMobile?: () => void
}

export function canAccessNavItem(
  item: NavSubItem,
  effectiveRole: string,
  rights: string[],
  accountStatus: string = 'active'
): boolean {
  // PENDING USER GATE: If account is pending approval, ONLY Overview and Settings are allowed
  if (accountStatus === 'pending') {
    return item.href === '/dashboard' || item.href === '/dashboard/settings'
  }
  if (effectiveRole === 'superadmin') return true
  if (item.superadminOnly) return false
  if (item.adminOnly) return effectiveRole === 'admin'
  if (effectiveRole === 'admin') return true
  if (!item.requiredAnyRights || item.requiredAnyRights.length === 0) return true
  return item.requiredAnyRights.some((r) => rights.includes(r))
}

export default function Sidebar({
  effectiveRole,
  rights,
  accountStatus = 'active',
  mobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname()
  const [isCollapsed, setIsCollapsed] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem('hope_sidebar_collapsed') === 'true'
    setIsCollapsed(saved)
  }, [])

  function toggleCollapse() {
    const next = !isCollapsed
    setIsCollapsed(next)
    localStorage.setItem('hope_sidebar_collapsed', String(next))
  }

  const visibleSubsystems = SUBSYSTEM_NAVIGATION.map((sub) => ({
    ...sub,
    items: sub.items.filter((item) => canAccessNavItem(item, effectiveRole, rights, accountStatus)),
  })).filter((sub) => sub.items.length > 0)

  const renderNav = (collapsed: boolean) => (
    <div className={`flex flex-col h-full justify-between select-none ${collapsed ? 'p-2' : 'p-3.5'}`}>
      <div className="space-y-3">
        {/* Collapse toggle header for desktop */}
        <div className={`hidden lg:flex items-center ${collapsed ? 'justify-center' : 'justify-end'} pb-1`}>
          <button
            type="button"
            onClick={toggleCollapse}
            className="p-1 rounded text-muted-text hover:text-charcoal-text dark:hover:text-dark-text hover:bg-gray-100 dark:hover:bg-dark-border transition"
            title={collapsed ? 'Expand sidebar' : 'Minimize sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Minimize sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {visibleSubsystems.map((group) => (
          <div key={group.id} className="space-y-1">
            {!collapsed ? (
              <div className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-text dark:text-dark-muted">
                {group.title}
              </div>
            ) : (
              <div className="border-t border-gray-100 dark:border-dark-border my-1.5" />
            )}
            <nav className="space-y-0.5" aria-label={group.title}>
              {group.items.map((item) => {
                const Icon = item.icon || ChevronRight
                const isActive =
                  item.href === '/dashboard'
                    ? pathname === '/dashboard'
                    : pathname.startsWith(item.href)

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onCloseMobile}
                    title={item.label}
                    className={`flex items-center rounded-md text-xs font-medium transition group relative ${
                      collapsed
                        ? 'justify-center p-2.5'
                        : 'gap-2.5 px-2.5 py-2'
                    } ${
                      isActive
                        ? 'bg-primary-green text-white font-semibold shadow-sm'
                        : 'text-charcoal-text dark:text-dark-text hover:bg-gray-100/80 dark:hover:bg-dark-border/60'
                    }`}
                  >
                    {/* Active accent pill */}
                    {isActive && (
                      <span className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 bg-banana-gold rounded-r-full ${collapsed ? 'h-5' : 'h-4'}`} />
                    )}
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive
                          ? 'text-banana-gold'
                          : 'text-muted-text dark:text-dark-muted group-hover:text-primary-green dark:group-hover:text-leaf-green'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                )
              })}
            </nav>
          </div>
        ))}
      </div>

      {/* System Municipal Footer Badge */}
      <div className={`pt-4 border-t border-gray-200 dark:border-dark-border text-[11px] text-muted-text dark:text-dark-muted ${collapsed ? 'text-center' : 'space-y-1'}`}>
        {!collapsed ? (
          <>
            <div className="font-semibold text-charcoal-text dark:text-dark-text">
              Hope, Inc. ERP
            </div>
            <div className="text-[10px] text-gray-400">Enterprise Edition • v2.0</div>
          </>
        ) : (
          <div className="text-[10px] font-mono font-bold text-leaf-green" title="Hope, Inc. ERP v2.0">
            v2.0
          </div>
        )}
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-gray-200 dark:border-dark-border bg-white dark:bg-dark-surface h-[calc(100vh-3.5rem)] overflow-y-auto shrink-0 print:hidden transition-all duration-200 ${
          isCollapsed ? 'w-[68px]' : 'w-64'
        }`}
      >
        {renderNav(isCollapsed)}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="lg:hidden fixed inset-0 z-50 flex print:hidden"
        >
          <div
            className="fixed inset-0 bg-[#1C2A1E]/50 backdrop-blur-sm transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="relative flex flex-col w-64 max-w-xs bg-white dark:bg-dark-surface border-r border-gray-200 dark:border-dark-border shadow-modal h-full">
            <div className="p-3 border-b border-gray-200 dark:border-dark-border flex items-center justify-between">
              <span className="font-bold text-xs uppercase tracking-wider text-primary-green dark:text-leaf-green">
                Navigation Menu
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-1 rounded text-gray-500 hover:bg-gray-100 text-xs"
                aria-label="Close menu"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderNav(false)}</div>
          </div>
        </div>
      )}
    </>
  )
}
