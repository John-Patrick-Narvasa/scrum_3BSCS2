export type CareerPositionStatus = 'current' | 'latest_separated' | 'scheduled' | 'past' | 'inactive'

export interface CareerStatusInput {
  empno: string
  effdate: string
  jobcode: string
  is_deleted?: boolean | null
  sepdate?: string | null
}

/**
 * Determines the latest active effective date per employee (respecting sepdate when separated)
 * and classifies each job history row as current, latest_separated, scheduled, past, or inactive.
 */
export function computeCareerPositionStatuses<T extends CareerStatusInput>(
  records: T[],
  referenceRows?: CareerStatusInput[],
  todayStr?: string
): Map<string, CareerPositionStatus> {
  const today = todayStr || new Date().toISOString().split('T')[0]
  const source = referenceRows && referenceRows.length > 0 ? referenceRows : records

  // Track employee separation date and active rows per employee
  const empSepMap = new Map<string, string | null>()
  const empActiveEffDates = new Map<string, string[]>()

  for (const r of source) {
    if (r.sepdate !== undefined) {
      empSepMap.set(r.empno, r.sepdate ?? null)
    }
    if (!r.is_deleted) {
      const list = empActiveEffDates.get(r.empno) ?? []
      list.push(r.effdate)
      empActiveEffDates.set(r.empno, list)
    }
  }

  for (const r of records) {
    if (r.sepdate !== undefined && !empSepMap.has(r.empno)) {
      empSepMap.set(r.empno, r.sepdate ?? null)
    }
  }

  // Determine the latest qualifying effective date for each employee
  const latestEffByEmp = new Map<string, { effdate: string; isSeparated: boolean }>()

  for (const [empno, dates] of empActiveEffDates.entries()) {
    const sepdate = empSepMap.get(empno) ?? null
    const isSeparated = Boolean(sepdate && sepdate <= today)
    const cutoff = isSeparated && sepdate ? sepdate : today

    const eligible = dates.filter((d) => d <= cutoff).sort()
    if (eligible.length > 0) {
      latestEffByEmp.set(empno, {
        effdate: eligible[eligible.length - 1],
        isSeparated,
      })
    } else if (isSeparated && dates.length > 0) {
      // Fallback if all entries are after sepdate (edge case)
      const fallback = dates.filter((d) => d <= today).sort()
      if (fallback.length > 0) {
        latestEffByEmp.set(empno, {
          effdate: fallback[fallback.length - 1],
          isSeparated: true,
        })
      }
    }
  }

  const result = new Map<string, CareerPositionStatus>()
  for (const r of records) {
    const key = `${r.empno}|${r.jobcode}|${r.effdate}`
    if (r.is_deleted) {
      result.set(key, 'inactive')
      continue
    }
    if (r.effdate > today) {
      result.set(key, 'scheduled')
      continue
    }
    const latestInfo = latestEffByEmp.get(r.empno)
    if (latestInfo && latestInfo.effdate === r.effdate) {
      result.set(key, latestInfo.isSeparated ? 'latest_separated' : 'current')
    } else {
      result.set(key, 'past')
    }
  }

  return result
}
