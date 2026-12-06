'use server'

import {
  reportTypeEnum,
  dateRangeTopNFilterSchema,
  employeeHistoryReportQuerySchema,
  ReportType,
} from '@/lib/validations/reports.schema'
import {
  getTopCustomersReport,
  getProductMasterListReport,
  getTopProductsReport,
  getActiveEmployeesReport,
  getAllEmployeesReport,
  getEmployeeJobHistoryReport,
  getTopSalesReport,
} from '@/lib/services/reports.service'

export interface RunReportPayload {
  reportType: ReportType
  dateFrom?: string
  dateTo?: string
  topN?: number
  empNo?: string
}

export async function runReportAction(payload: RunReportPayload) {
  const typeCheck = reportTypeEnum.safeParse(payload.reportType)
  if (!typeCheck.success) {
    return { success: false, error: 'Invalid report type selected.' }
  }

  try {
    switch (typeCheck.data) {
      case 'TOP_CUSTOMERS': {
        const parsed = dateRangeTopNFilterSchema.safeParse(payload)
        if (!parsed.success) {
          return { success: false, errors: parsed.error.flatten().fieldErrors }
        }
        const data = await getTopCustomersReport(parsed.data)
        return { success: true, reportType: typeCheck.data, data }
      }

      case 'PRODUCT_MASTER': {
        const data = await getProductMasterListReport()
        return { success: true, reportType: typeCheck.data, data }
      }

      case 'TOP_PRODUCTS': {
        const parsed = dateRangeTopNFilterSchema.safeParse(payload)
        if (!parsed.success) {
          return { success: false, errors: parsed.error.flatten().fieldErrors }
        }
        const data = await getTopProductsReport(parsed.data)
        return { success: true, reportType: typeCheck.data, data }
      }

      case 'ACTIVE_EMPLOYEES': {
        const data = await getActiveEmployeesReport()
        return { success: true, reportType: typeCheck.data, data }
      }

      case 'ALL_EMPLOYEES': {
        const data = await getAllEmployeesReport()
        return { success: true, reportType: typeCheck.data, data }
      }

      case 'EMPLOYEE_JOB_HISTORY': {
        const parsed = employeeHistoryReportQuerySchema.safeParse(payload)
        if (!parsed.success) {
          return { success: false, errors: parsed.error.flatten().fieldErrors }
        }
        const data = await getEmployeeJobHistoryReport(parsed.data)
        return { success: true, reportType: typeCheck.data, data }
      }

      case 'TOP_SALES': {
        const parsed = dateRangeTopNFilterSchema.safeParse(payload)
        if (!parsed.success) {
          return { success: false, errors: parsed.error.flatten().fieldErrors }
        }
        const data = await getTopSalesReport(parsed.data)
        return { success: true, reportType: typeCheck.data, data }
      }
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to generate report',
    }
  }
}