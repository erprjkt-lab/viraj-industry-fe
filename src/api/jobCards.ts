import { apiRequest, downloadFile } from '@/api/client'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type {
  ApiJobCard,
  ApiJobCardQtyRevision,
  CreateJobCardPayload,
  JobCardFilters,
  JobCardQtyRevisionPayload,
} from '@/types/api/production'

export function listJobCards(
  filters: JobCardFilters = {},
  perPage = 200,
  page = 1,
): Promise<PaginatedEnvelope<ApiJobCard>> {
  return apiRequest('/api/v1/job-cards', { query: { ...filters, per_page: perPage, page } })
}

/** Downloads the filtered job card list — same filters as listJobCards. */
export function exportJobCards(format: 'excel' | 'pdf', filters: JobCardFilters = {}) {
  const extension = format === 'excel' ? 'csv' : 'pdf'
  return downloadFile(`/api/v1/job-cards/export/${format}`, `job-cards.${extension}`, {
    ...filters,
  })
}

export function getJobCard(id: number): Promise<ApiEnvelope<ApiJobCard>> {
  return apiRequest(`/api/v1/job-cards/${id}`)
}

export function createJobCard(payload: CreateJobCardPayload): Promise<ApiEnvelope<ApiJobCard>> {
  return apiRequest('/api/v1/job-cards', { method: 'POST', body: payload })
}

/** Draft cards only; ERP-BE refuses while material, a challan etc. is still on the card,
 *  with a message naming what to undo first. */
export function deleteJobCard(id: number): Promise<void> {
  return apiRequest(`/api/v1/job-cards/${id}`, { method: 'DELETE' })
}

export function listQtyRevisions(jobCardId: number): Promise<ApiEnvelope<ApiJobCardQtyRevision[]>> {
  return apiRequest(`/api/v1/job-cards/${jobCardId}/qty-revisions`)
}

/** ERP-BE refuses a qty below what's already done + in progress, with a message to show as-is. */
export function createQtyRevision(
  jobCardId: number,
  payload: JobCardQtyRevisionPayload,
): Promise<ApiEnvelope<ApiJobCardQtyRevision>> {
  return apiRequest(`/api/v1/job-cards/${jobCardId}/qty-revisions`, {
    method: 'POST',
    body: payload,
  })
}

/** Undo — ERP-BE only accepts the latest revision of a job card. */
export function deleteQtyRevision(revisionId: number): Promise<void> {
  return apiRequest(`/api/v1/qty-revisions/${revisionId}`, { method: 'DELETE' })
}
