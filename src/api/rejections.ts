import { apiRequest } from '@/api/client'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type {
  ApiPendingRejectionGroup,
  ApiRejection,
  ApiRejectionReason,
  ApiRejectionReview,
  CreateRejectionReviewPayload,
  RejectionReasonPayload,
} from '@/types/api/production'

export function listRejectionsForJobCard(jobCardId: number): Promise<ApiEnvelope<ApiRejection[]>> {
  return apiRequest(`/api/v1/job-cards/${jobCardId}/rejections`)
}

/** Paged on ERP-BE; `search` matches job card no., item and process. */
export function listPendingRejections(
  params: { page?: number; perPage?: number; search?: string } = {},
): Promise<PaginatedEnvelope<ApiRejection>> {
  return apiRequest('/api/v1/rejections/pending', {
    query: {
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      ...(params.search ? { search: params.search } : {}),
    },
  })
}

/** Pending rejections grouped by job card, paged by job card; same `search` as above. */
export function listPendingRejectionGroups(
  params: { page?: number; perPage?: number; search?: string } = {},
): Promise<PaginatedEnvelope<ApiPendingRejectionGroup>> {
  return apiRequest('/api/v1/rejections/pending-by-job-card', {
    query: {
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      ...(params.search ? { search: params.search } : {}),
    },
  })
}

export function listRejectionReviews(
  rejectionId: number,
): Promise<ApiEnvelope<ApiRejectionReview[]>> {
  return apiRequest(`/api/v1/rejections/${rejectionId}/reviews`)
}

export function createRejectionReview(
  rejectionId: number,
  payload: CreateRejectionReviewPayload,
): Promise<ApiEnvelope<ApiRejectionReview>> {
  return apiRequest(`/api/v1/rejections/${rejectionId}/reviews`, {
    method: 'POST',
    body: payload,
  })
}

export function approveRejectionReview(
  rejectionReviewId: number,
): Promise<ApiEnvelope<ApiRejectionReview>> {
  return apiRequest(`/api/v1/rejection-reviews/${rejectionReviewId}/approve`, { method: 'POST' })
}

export interface RejectionReasonFilters {
  page?: number
  type?: number
  status?: number
  search?: string
}

export function listRejectionReasons(
  filters: RejectionReasonFilters = {},
  perPage = 100,
): Promise<PaginatedEnvelope<ApiRejectionReason>> {
  return apiRequest('/api/v1/rejection-reasons', { query: { ...filters, per_page: perPage } })
}

export function createRejectionReason(
  payload: RejectionReasonPayload,
): Promise<ApiEnvelope<ApiRejectionReason>> {
  return apiRequest('/api/v1/rejection-reasons', { method: 'POST', body: payload })
}

export function updateRejectionReason(
  id: number,
  payload: Partial<RejectionReasonPayload>,
): Promise<ApiEnvelope<ApiRejectionReason>> {
  return apiRequest(`/api/v1/rejection-reasons/${id}`, { method: 'PUT', body: payload })
}

export function deleteRejectionReason(id: number): Promise<ApiEnvelope<null>> {
  return apiRequest(`/api/v1/rejection-reasons/${id}`, { method: 'DELETE' })
}
