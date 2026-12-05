import { apiRequest } from '@/api/client'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type { ApiJobCardChallanRequest, CreateChallanRequestPayload } from '@/types/api/production'

export function listChallanRequestsForJobCard(
  jobCardId: number,
): Promise<ApiEnvelope<ApiJobCardChallanRequest[]>> {
  return apiRequest(`/api/v1/job-cards/${jobCardId}/challan-requests`)
}

export function createChallanRequest(
  jobCardId: number,
  payload: CreateChallanRequestPayload,
): Promise<ApiEnvelope<ApiJobCardChallanRequest>> {
  return apiRequest(`/api/v1/job-cards/${jobCardId}/challan-requests`, {
    method: 'POST',
    body: payload,
  })
}

/** Paged on ERP-BE, oldest first; `search` matches job card no., item and process. */
export function listPendingChallanRequests(
  params: { page?: number; perPage?: number; search?: string } = {},
): Promise<PaginatedEnvelope<ApiJobCardChallanRequest>> {
  return apiRequest('/api/v1/challan-requests/pending', {
    query: {
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      ...(params.search ? { search: params.search } : {}),
    },
  })
}

export function deleteChallanRequest(requestId: number): Promise<void> {
  return apiRequest(`/api/v1/challan-requests/${requestId}`, { method: 'DELETE' })
}
