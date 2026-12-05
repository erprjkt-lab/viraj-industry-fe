import { apiRequest } from '@/api/client'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type { ApiProcessLog, CreateProcessLogPayload } from '@/types/api/production'

export function listProcessLogs(
  jobCardId: number,
  perPage = 200,
  page = 1,
): Promise<PaginatedEnvelope<ApiProcessLog>> {
  return apiRequest(`/api/v1/job-cards/${jobCardId}/process-logs`, {
    query: { per_page: perPage, page },
  })
}

export function createProcessLog(
  jobCardId: number,
  payload: CreateProcessLogPayload,
): Promise<ApiEnvelope<ApiProcessLog>> {
  return apiRequest(`/api/v1/job-cards/${jobCardId}/process-logs`, {
    method: 'POST',
    body: payload,
  })
}

export function deleteProcessLog(processLogId: number): Promise<void> {
  return apiRequest(`/api/v1/process-logs/${processLogId}`, { method: 'DELETE' })
}
