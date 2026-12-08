// ==========================================
// HUMAN RESOURCES ACTIONS
// ==========================================
// import HR schema validation rules
'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentAuthUserContext, requireRight } from '@/lib/services/auth.service'
import {
  createDepartmentSchema,
  updateDepartmentSchema,
  departmentCodeSchema,
  createJobSchema,
  updateJobSchema,
  jobCodeSchema,
  createEmployeeSchema,
  updateEmployeeSchema,
  employeeNoSchema,
  addJobHistorySchema,
  updateJobHistorySchema,
  jobHistoryKeySchema,
  CreateDepartmentInput,
  UpdateDepartmentInput,
  DepartmentCodeInput,
  CreateJobInput,
  UpdateJobInput,
  JobCodeInput,
  CreateEmployeeInput,
  UpdateEmployeeInput,
  EmployeeNoInput,
  AddJobHistoryInput,
  UpdateJobHistoryInput,
  JobHistoryKeyInput,
} from '@/lib/validations/hr.schema'
import {
  createDepartment,
  updateDepartment,
  softDeleteDepartment,
  restoreDepartment,
  createJob,
  updateJob,
  softDeleteJob,
  restoreJob,
  createEmployee,
  updateEmployee,
  softDeleteEmployee,
  restoreEmployee,
  addJobHistory,
  updateJobHistory,
  softDeleteJobHistory,
  restoreJobHistory,
  getEmployeeProfileTimeline,
} from '@/lib/services/hr.service'

async function assertAdminOrSuperadmin() {
  const ctx = await getCurrentAuthUserContext()
  const role = ctx?.profile?.role
  if (role !== 'admin' && role !== 'superadmin') {
    throw new Error('Only Admin or Superadmin can restore soft-deleted HR records.')
  }
}

function revalidateHrRoutes() {
  revalidatePath('/dashboard/hr/departments')
  revalidatePath('/dashboard/hr/jobs')
  revalidatePath('/dashboard/hr/employees')
  revalidatePath('/dashboard/hr/history')
}

// DEPARTMENT ACTIONS
// createDepartmentAction - require DEPT_ADD right; create new department record
export async function createDepartmentAction(input: CreateDepartmentInput) {
  const validation = createDepartmentSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('DEPT_ADD')
    const data = await createDepartment(validation.data)
    revalidateHrRoutes()
    return { success: true, data, message: `Department ${data.deptcode} created.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to create department' }
  }
}

// updateDepartmentAction - require DEPT_EDIT right; modify department details
export async function updateDepartmentAction(input: UpdateDepartmentInput) {
  const validation = updateDepartmentSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('DEPT_EDIT')
    const data = await updateDepartment(validation.data)
    revalidateHrRoutes()
    return { success: true, data, message: `Department ${data.deptcode} updated.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to update department' }
  }
}

// deleteDepartmentAction - require DEPT_DEL right; soft-delete department
export async function deleteDepartmentAction(input: DepartmentCodeInput) {
  const validation = departmentCodeSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('DEPT_DEL')
    await softDeleteDepartment(validation.data.deptCode)
    revalidateHrRoutes()
    return { success: true, message: `Department ${validation.data.deptCode} deactivated.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to delete department' }
  }
}

// restoreDepartmentAction - require Admin/Superadmin role & DEPT_DEL right; restore department
export async function restoreDepartmentAction(input: DepartmentCodeInput) {
  const validation = departmentCodeSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('DEPT_DEL')
    await assertAdminOrSuperadmin()
    await restoreDepartment(validation.data.deptCode)
    revalidateHrRoutes()
    return { success: true, message: `Department ${validation.data.deptCode} restored.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to restore department' }
  }
}


// JOB ACTIONS
// createJobAction - require JOB_ADD right; add new job designation
export async function createJobAction(input: CreateJobInput) {
  const validation = createJobSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('JOB_ADD')
    const data = await createJob(validation.data)
    revalidateHrRoutes()
    return { success: true, data, message: `Job ${data.jobcode} created.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to create job' }
  }
}

// updateJobAction - require JOB_EDIT right; edit job description
export async function updateJobAction(input: UpdateJobInput) {
  const validation = updateJobSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('JOB_EDIT')
    const data = await updateJob(validation.data)
    revalidateHrRoutes()
    return { success: true, data, message: `Job ${data.jobcode} updated.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to update job' }
  }
}

// deleteJobAction - require JOB_DEL right; soft-delete job row
export async function deleteJobAction(input: JobCodeInput) {
  const validation = jobCodeSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('JOB_DEL')
    await softDeleteJob(validation.data.jobCode)
    revalidateHrRoutes()
    return { success: true, message: `Job ${validation.data.jobCode} deactivated.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to delete job' }
  }
}

// restoreJobAction - require Admin/Superadmin role & JOB_DEL right; restore job row
export async function restoreJobAction(input: JobCodeInput) {
  const validation = jobCodeSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('JOB_DEL')
    await assertAdminOrSuperadmin()
    await restoreJob(validation.data.jobCode)
    revalidateHrRoutes()
    return { success: true, message: `Job ${validation.data.jobCode} restored.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to restore job' }
  }
}


// EMPLOYEE ACTIONS
// createEmployeeAction - require EMP_ADD right; register new employee
export async function createEmployeeAction(input: CreateEmployeeInput) {
  const validation = createEmployeeSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('EMP_ADD')
    const data = await createEmployee(validation.data)
    revalidateHrRoutes()
    return { success: true, data, message: `Employee ${data.empno} registered.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to create employee' }
  }
}

// updateEmployeeAction - require EMP_EDIT right; update personnel profile
export async function updateEmployeeAction(input: UpdateEmployeeInput) {
  const validation = updateEmployeeSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('EMP_EDIT')
    const data = await updateEmployee(validation.data)
    revalidateHrRoutes()
    return { success: true, data, message: `Employee ${data.empno} updated.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to update employee' }
  }
}

// deleteEmployeeAction - require EMP_DEL right; soft-delete employee record
export async function deleteEmployeeAction(input: EmployeeNoInput) {
  const validation = employeeNoSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('EMP_DEL')
    await softDeleteEmployee(validation.data.empNo)
    revalidateHrRoutes()
    return { success: true, message: `Employee ${validation.data.empNo} deactivated.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to delete employee' }
  }
}

// restoreEmployeeAction - require Admin/Superadmin role & EMP_DEL right; restore employee record
export async function restoreEmployeeAction(input: EmployeeNoInput) {
  const validation = employeeNoSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('EMP_DEL')
    await assertAdminOrSuperadmin()
    await restoreEmployee(validation.data.empNo)
    revalidateHrRoutes()
    return { success: true, message: `Employee ${validation.data.empNo} restored.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to restore employee' }
  }
}

export async function getEmployeeTimelineAction(empNo: string) {
  try {
    const data = await getEmployeeProfileTimeline(empNo)
    return { success: true, data }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to fetch timeline' }
  }
}

// JOB HISTORY ACTIONS
// addJobHistoryAction - require JHIST_ADD right; record promotion, transfer, or salary adjustment
export async function addJobHistoryAction(input: AddJobHistoryInput) {
  const validation = addJobHistorySchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('JHIST_ADD')
    const data = await addJobHistory(validation.data)
    revalidateHrRoutes()
    return {
      success: true,
      data,
      message: `Job history recorded for ${data.empno} (${data.jobcode} @ ${data.effdate}).`,
    }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to add job history' }
  }
}

// updateJobHistoryAction - require JHIST_EDIT right; modify job history entry
export async function updateJobHistoryAction(input: UpdateJobHistoryInput) {
  const validation = updateJobHistorySchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('JHIST_EDIT')
    const data = await updateJobHistory(validation.data)
    revalidateHrRoutes()
    return { success: true, data, message: `Job history updated for ${data.empno}.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to update job history' }
  }
}

// deleteJobHistoryAction - require JHIST_DEL right; soft-delete job history entry
export async function deleteJobHistoryAction(input: JobHistoryKeyInput) {
  const validation = jobHistoryKeySchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('JHIST_DEL')
    await softDeleteJobHistory(validation.data)
    revalidateHrRoutes()
    return { success: true, message: `Job history entry deactivated.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to delete job history' }
  }
}

// restoreJobHistoryAction - require Admin/Superadmin role & JHIST_DEL right; restore entry
export async function restoreJobHistoryAction(input: JobHistoryKeyInput) {
  const validation = jobHistoryKeySchema.safeParse(input)
  if (!validation.success) {
    return { success: false, errors: validation.error.flatten().fieldErrors }
  }

  try {
    await requireRight('JHIST_DEL')
    await assertAdminOrSuperadmin()
    await restoreJobHistory(validation.data)
    revalidateHrRoutes()
    return { success: true, message: `Job history entry restored.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to restore job history' }
  }
}
