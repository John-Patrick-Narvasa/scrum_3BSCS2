export type RequestableRoleKey =
  | 'CUST_ADMIN'
  | 'HR_ADMIN'
  | 'PROD_ADMIN'
  | 'SALES_ADMIN'
  | 'SYSTEM_ADMIN'
  | 'SUPERADMIN'

export const REQUESTABLE_ROLE_PRESET_RIGHTS: Record<
  Exclude<RequestableRoleKey, 'SYSTEM_ADMIN' | 'SUPERADMIN'>,
  readonly string[]
> = {
  CUST_ADMIN: ['CUST_VIEW', 'CUST_ADD', 'CUST_EDIT', 'CUST_DEL', 'REP_TOPCUST'],
  HR_ADMIN: [
    'DEPT_VIEW', 'DEPT_ADD', 'DEPT_EDIT', 'DEPT_DEL',
    'JOB_VIEW', 'JOB_ADD', 'JOB_EDIT', 'JOB_DEL',
    'EMP_VIEW', 'EMP_ADD', 'EMP_EDIT', 'EMP_DEL',
    'JHIST_VIEW', 'JHIST_ADD', 'JHIST_EDIT', 'JHIST_DEL',
    'REP_ACTEMP', 'REP_ALLEMP', 'REP_JOBHIST',
  ],
  PROD_ADMIN: [
    'PROD_VIEW', 'PROD_ADD', 'PROD_EDIT', 'PROD_DEL',
    'PRICE_VIEW', 'PRICE_ADD', 'PRICE_EDIT', 'PRICE_DEL',
    'REP_PRODMASTER', 'REP_TOPPROD',
  ],
  SALES_ADMIN: [
    'CUST_VIEW', 'EMP_VIEW', 'PROD_VIEW', 'PRICE_VIEW',
    'SALE_VIEW', 'SALE_ADD', 'SALE_EDIT', 'SALE_DEL',
    'SDTL_VIEW', 'SDTL_ADD', 'SDTL_EDIT', 'SDTL_DEL',
    'PAY_VIEW', 'PAY_ADD', 'PAY_EDIT', 'PAY_DEL',
    'REP_TOPSALES', 'REP_TOPCUST',
  ],
}

/**
 * Returns true if the user currently holds the requested role or all of its preset rights.
 * If an admin/superadmin revokes the role or any of its rights, this returns false so
 * the user can request it again.
 */
export function isRequestableRoleActive(
  roleKey: RequestableRoleKey,
  actualRole: string,
  userRights: string[]
): boolean {
  if (actualRole === 'superadmin') return true
  if (roleKey === 'SUPERADMIN') return false
  if (roleKey === 'SYSTEM_ADMIN') return actualRole === 'admin'
  if (actualRole === 'admin') return true

  const requiredRights = REQUESTABLE_ROLE_PRESET_RIGHTS[roleKey]
  const rightsSet = new Set(userRights)
  return requiredRights.every((r) => rightsSet.has(r))
}
