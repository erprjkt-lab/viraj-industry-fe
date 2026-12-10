import { apiRequest, downloadFile } from '@/api/client'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type { ApiJobCard, CreateJobCardPayload, JobCardFilters } from '@/types/api/production'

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
