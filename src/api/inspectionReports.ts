import { apiRequest } from '@/api/client'
import type { ApiEnvelope } from '@/types/api'
import type {
  AddInspectionReadingPayload,
  ApiInspectionReading,
  ApiInspectionReport,
  CreateIncomingInspectionReportPayload,
  CreateInspectionReportPayload,
} from '@/types/api/quality'

export function listInspectionReportsForJobCard(
  jobCardId: number,
): Promise<ApiEnvelope<ApiInspectionReport[]>> {
  return apiRequest(`/api/v1/job-cards/${jobCardId}/inspection-reports`)
}

export function listIncomingInspectionReportsForGrnItem(
  grnItemId: number,
): Promise<ApiEnvelope<ApiInspectionReport[]>> {
  return apiRequest(`/api/v1/grn-items/${grnItemId}/iir-reports`)
}

export function getInspectionReport(id: number): Promise<ApiEnvelope<ApiInspectionReport>> {
  return apiRequest(`/api/v1/inspection-reports/${id}`)
}

export function createInspectionReport(
  jobCardId: number,
  payload: CreateInspectionReportPayload,
): Promise<ApiEnvelope<ApiInspectionReport>> {
  return apiRequest(`/api/v1/job-cards/${jobCardId}/inspection-reports`, {
    method: 'POST',
    body: payload,
  })
}

export function createIncomingInspectionReport(
  grnItemId: number,
  payload: CreateIncomingInspectionReportPayload,
): Promise<ApiEnvelope<ApiInspectionReport>> {
  return apiRequest(`/api/v1/grn-items/${grnItemId}/iir-reports`, {
    method: 'POST',
    body: payload,
  })
}

export function approveInspectionReport(id: number): Promise<ApiEnvelope<ApiInspectionReport>> {
  return apiRequest(`/api/v1/inspection-reports/${id}/approve`, { method: 'POST' })
}

export function addInspectionReading(
  reportId: number,
  payload: AddInspectionReadingPayload,
): Promise<ApiEnvelope<ApiInspectionReading>> {
  return apiRequest(`/api/v1/inspection-reports/${reportId}/readings`, {
    method: 'POST',
    body: payload,
  })
}
