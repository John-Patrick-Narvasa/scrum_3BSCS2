// ==========================================
// HUMAN RESOURCES SERVICE
// ==========================================
import { createClient } from '@/lib/supabase/server'
import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { computeCareerPositionStatuses } from '@/lib/utils/job-history'
import {
  HrListQueryInput,
  CreateDepartmentInput,
  UpdateDepartmentInput,
  CreateJobInput,
  UpdateJobInput,
  CreateEmployeeInput,
  UpdateEmployeeInput,
  AddJobHistoryInput,
  UpdateJobHistoryInput,
  JobHistoryKeyInput,
  JobHistoryQueryInput,
} from '@/lib/validations/hr.schema'

async function canViewSensitiveHrFields(): Promise<boolean> {
  const ctx = await getCurrentAuthUserContext()
  const role = ctx?.profile?.role
  if (role === 'admin' || role === 'superadmin') return true
  return ctx?.rights.includes('JHIST_VIEW') ?? false
}

// DEPARTMENT & JOB LOOKUPS
// getDepartments() - list active/all departments
export async function getDepartments(rawQuery?: Partial<HrListQueryInput>) {
  const supabase = await createClient()
  const status = rawQuery?.status ?? 'All'
  const q = rawQuery?.q?.trim()

  let query = supabase
    .from('department')
    .select('*', { count: 'exact' })
    .order('deptcode', { ascending: true })

  if (status === 'Active') query = query.eq('is_deleted', false)
  if (status === 'Inactive') query = query.eq('is_deleted', true)
  if (q) query = query.or(`deptcode.ilike.%${q}%,deptname.ilike.%${q}%`)

  const { data, error, count } = await query
  if (error) throw new Error(error.message)

  return { departments: data ?? [], total: count ?? 0 }
}

// createDepartment() / updateDepartment() / softDeleteDepartment() / restoreDepartment()
export async function createDepartment(input: CreateDepartmentInput) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('department')
    .insert({
      deptcode: input.deptCode,
      deptname: input.deptName,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

export async function updateDepartment(input: UpdateDepartmentInput) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('department')
    .update({ deptname: input.deptName })
    .eq('deptcode', input.deptCode)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

export async function softDeleteDepartment(deptCode: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('department')
    .update({ is_deleted: true })
    .eq('deptcode', deptCode)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

export async function restoreDepartment(deptCode: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('department')
    .update({ is_deleted: false })
    .eq('deptcode', deptCode)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

// getJobs() - list active/all job titles
export async function getJobs(rawQuery?: Partial<HrListQueryInput>) {
  const supabase = await createClient()
  const status = rawQuery?.status ?? 'All'
  const q = rawQuery?.q?.trim()

  let query = supabase
    .from('job')
    .select('*', { count: 'exact' })
    .order('jobcode', { ascending: true })

  if (status === 'Active') query = query.eq('is_deleted', false)
  if (status === 'Inactive') query = query.eq('is_deleted', true)
  if (q) query = query.or(`jobcode.ilike.%${q}%,jobdesc.ilike.%${q}%`)

  const { data, error, count } = await query
  if (error) throw new Error(error.message)

  return { jobs: data ?? [], total: count ?? 0 }
}

// createJob() / updateJob() / softDeleteJob() / restoreJob()
export async function createJob(input: CreateJobInput) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('job')
    .insert({
      jobcode: input.jobCode,
      jobdesc: input.jobDesc,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

export async function updateJob(input: UpdateJobInput) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('job')
    .update({ jobdesc: input.jobDesc })
    .eq('jobcode', input.jobCode)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

export async function softDeleteJob(jobCode: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('job')
    .update({ is_deleted: true })
    .eq('jobcode', jobCode)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

export async function restoreJob(jobCode: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('job')
    .update({ is_deleted: false })
    .eq('jobcode', jobCode)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}


// EMPLOYEE MANAGEMENT
// getEmployees() - list employees (masks birthdate based on JHIST_VIEW permission)
export async function getEmployees(rawQuery?: Partial<HrListQueryInput>) {
  const supabase = await createClient()
  const page = rawQuery?.page ?? 1
  const limit = rawQuery?.limit ?? 100
  const status = rawQuery?.status ?? 'All'
  const q = rawQuery?.q?.trim()

  const from = (page - 1) * limit
  const to = from + limit - 1

  const [canViewSensitive, queryRes] = await Promise.all([
    canViewSensitiveHrFields(),
    (() => {
      let query = supabase
        .from('employee')
        .select('*', { count: 'exact' })
        .order('empno', { ascending: true })
        .range(from, to)

      if (status === 'Active') query = query.eq('is_deleted', false)
      if (status === 'Inactive') query = query.eq('is_deleted', true)
      if (q) {
        query = query.or(`empno.ilike.%${q}%,lastname.ilike.%${q}%,firstname.ilike.%${q}%`)
      }
      return query
    })(),
  ])

  if (queryRes.error) throw new Error(queryRes.error.message)

  // Mask birthdate if caller lacks JHIST_VIEW permission
  const employees = (queryRes.data ?? []).map((emp) => ({
    ...emp,
    birthdate: canViewSensitive ? emp.birthdate : null,
  }))

  return {
    employees,
    total: queryRes.count ?? 0,
    canViewSensitive,
  }
}

// getEmployeeByEmpNo() - fetch single employee details
export async function getEmployeeByEmpNo(empNo: string) {
  const supabase = await createClient()
  const canViewSensitive = await canViewSensitiveHrFields()

  const { data, error } = await supabase
    .from('employee')
    .select('*')
    .eq('empno', empNo)
    .single()

  if (error) throw new Error(error.message)

  return {
    ...data,
    birthdate: canViewSensitive ? data.birthdate : null,
  }
}

// getEmployeeProfileTimeline() - fetch employee career timeline and job history
export async function getEmployeeProfileTimeline(empNo: string) {
  const [employee, history] = await Promise.all([
    getEmployeeByEmpNo(empNo),
    getEmployeeJobHistory({ empNo }),
  ])

  return {
    employee,
    timeline: history.records,
  }
}

// createEmployee() - generate empNo sequence and insert employee record
export async function createEmployee(input: CreateEmployeeInput) {
  const supabase = await createClient()
  const firstName = input.firstName.trim()
  const lastName = input.lastName.trim()

  const { data: existing, error: dupError } = await supabase
    .from('employee')
    .select('empno, is_deleted')
    .ilike('firstname', firstName)
    .ilike('lastname', lastName)
    .eq('birthdate', input.birthDate)
    .limit(1)
    .maybeSingle()

  if (dupError) throw new Error(dupError.message)
  if (existing) {
    throw new Error(
      `Duplicate employee: "${firstName} ${lastName}" (${input.birthDate}) already exists as ${existing.empno}${existing.is_deleted ? ' (Inactive)' : ''}.`
    )
  }

  // Generate next sequence ID from 006_ids.sql
  const { data: nextEmpNo, error: seqError } = await supabase.rpc('next_empno')
  if (seqError || !nextEmpNo) {
    throw new Error(seqError?.message || 'Failed to generate employee number')
  }

  const { data, error } = await supabase
    .from('employee')
    .insert({
      empno: nextEmpNo,
      lastname: lastName,
      firstname: firstName,
      gender: input.gender,
      birthdate: input.birthDate,
      hiredate: input.hireDate,
      sepdate: input.sepDate ?? null,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

// updateEmployee() - update employee info (validates sepDate >= hireDate rule)
export async function updateEmployee(input: UpdateEmployeeInput) {
  const supabase = await createClient()
  const firstName = input.firstName.trim()
  const lastName = input.lastName.trim()

  if (input.sepDate && input.sepDate < input.hireDate) {
    throw new Error('Separation date cannot precede hire date.')
  }

  const { data: existing, error: dupError } = await supabase
    .from('employee')
    .select('empno, is_deleted')
    .ilike('firstname', firstName)
    .ilike('lastname', lastName)
    .eq('birthdate', input.birthDate)
    .neq('empno', input.empNo)
    .limit(1)
    .maybeSingle()

  if (dupError) throw new Error(dupError.message)
  if (existing) {
    throw new Error(
      `Duplicate employee: "${firstName} ${lastName}" (${input.birthDate}) already exists as ${existing.empno}${existing.is_deleted ? ' (Inactive)' : ''}.`
    )
  }

  const { data, error } = await supabase
    .from('employee')
    .update({
      lastname: lastName,
      firstname: firstName,
      gender: input.gender,
      birthdate: input.birthDate,
      hiredate: input.hireDate,
      sepdate: input.sepDate ?? null,
    })
    .eq('empno', input.empNo)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

// softDeleteEmployee() - soft-delete employee record
export async function softDeleteEmployee(empNo: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('employee')
    .update({ is_deleted: true })
    .eq('empno', empNo)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

// restoreEmployee() - restore soft-deleted employee
export async function restoreEmployee(empNo: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('employee')
    .update({ is_deleted: false })
    .eq('empno', empNo)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}


// JOB HISTORY MANAGEMENT
// getEmployeeJobHistory() - list history records for employee (masks salary unless JHIST_VIEW held)
export async function getEmployeeJobHistory(rawQuery?: Partial<JobHistoryQueryInput>) {
  const supabase = await createClient()
  const status = rawQuery?.status ?? 'All'
  const empNo = rawQuery?.empNo?.trim()
  const q = rawQuery?.q?.trim()

  const canViewSensitive = await canViewSensitiveHrFields()

  let query = supabase
    .from('jobhistory')
    .select(
      `
      *,
      employee:empno (empno, firstname, lastname, sepdate, is_deleted),
      job:jobcode (jobcode, jobdesc),
      department:deptcode (deptcode, deptname)
    `,
      { count: 'exact' }
    )
    .order('effdate', { ascending: false })

  if (empNo) query = query.eq('empno', empNo)
  if (status === 'Active') query = query.eq('is_deleted', false)
  if (status === 'Inactive') query = query.eq('is_deleted', true)
  if (q) {
    query = query.or(`empno.ilike.%${q}%,jobcode.ilike.%${q}%,deptcode.ilike.%${q}%`)
  }

  const { data, error, count } = await query
  if (error) throw new Error(error.message)

  const rows = data ?? []
  const empNos = Array.from(new Set(rows.map((r) => r.empno)))

  // Fetch active jobhistory rows for these employees so Current / Latest (Separated) is accurate even under filters
  let refRows: Array<{
    empno: string
    effdate: string
    jobcode: string
    is_deleted?: boolean | null
    sepdate?: string | null
  }> = []

  if (empNos.length > 0) {
    const { data: activeRefs } = await supabase
      .from('jobhistory')
      .select('empno, effdate, jobcode, is_deleted, employee:empno(sepdate)')
      .in('empno', empNos)
      .eq('is_deleted', false)

    refRows = (activeRefs ?? []).map((r: any) => {
      const empObj = Array.isArray(r.employee) ? r.employee[0] : r.employee
      return {
        empno: r.empno,
        effdate: r.effdate,
        jobcode: r.jobcode,
        is_deleted: r.is_deleted,
        sepdate: empObj?.sepdate ?? null,
      }
    })
  }

  const normalizedInputs = rows.map((row: any) => {
    const empObj = Array.isArray(row.employee) ? row.employee[0] : row.employee
    return {
      empno: row.empno,
      effdate: row.effdate,
      jobcode: row.jobcode,
      is_deleted: row.is_deleted,
      sepdate: empObj?.sepdate ?? null,
    }
  })

  const statusMap = computeCareerPositionStatuses(normalizedInputs, refRows)

  // Mask salary unless caller holds JHIST_VIEW or is Admin/Superadmin
  const records = rows.map((row: any) => {
    const key = `${row.empno}|${row.jobcode}|${row.effdate}`
    return {
      ...row,
      salary: canViewSensitive ? row.salary : null,
      careerStatus: statusMap.get(key) ?? (row.is_deleted ? 'inactive' : 'past'),
    }
  })

  return {
    records,
    total: count ?? 0,
    canViewSensitive,
  }
}

// addJobHistory() - insert new job history row
export async function addJobHistory(input: AddJobHistoryInput) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('jobhistory')
    .insert({
      empno: input.empNo,
      jobcode: input.jobCode,
      deptcode: input.deptCode,
      effdate: input.effDate,
      salary: input.salary,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

// updateJobHistory() - edit salary or position assignment
export async function updateJobHistory(input: UpdateJobHistoryInput) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('jobhistory')
    .update({
      deptcode: input.deptCode,
      salary: input.salary,
    })
    .eq('empno', input.empNo)
    .eq('jobcode', input.jobCode)
    .eq('effdate', input.effDate)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

// softDeleteJobHistory() - soft-delete job history record
export async function softDeleteJobHistory(key: JobHistoryKeyInput) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('jobhistory')
    .update({ is_deleted: true })
    .eq('empno', key.empNo)
    .eq('jobcode', key.jobCode)
    .eq('effdate', key.effDate)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

// restoreJobHistory() - restore job history record
export async function restoreJobHistory(key: JobHistoryKeyInput) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('jobhistory')
    .update({ is_deleted: false })
    .eq('empno', key.empNo)
    .eq('jobcode', key.jobCode)
    .eq('effdate', key.effDate)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}
