import { apiRequest } from '@/api/client'
import { dateRangeQuery, type DateRangeParams } from '@/api/dateRange'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type {
  ApiPurchaseRequisition,
  CreatePurchaseRequisitionPayload,
  UpdatePurchaseRequisitionPayload,
} from '@/types/api/procurement'

export function listPurchaseRequisitions(
  page = 1,
  perPage = 100,
  search?: string,
  status?: string,
  dates: DateRangeParams = {},
  /** ERP-BE's display status (APPROVED excludes ENQUIRY_CREATED). */
  displayStatus?: string,
): Promise<PaginatedEnvelope<ApiPurchaseRequisition>> {
  return apiRequest('/api/v1/purchase-requisitions', {
    query: {
      page,
      per_page: perPage,
      ...(search ? { search } : {}),
      ...(status ? { status } : {}),
      ...(displayStatus ? { display_status: displayStatus } : {}),
      ...dateRangeQuery(dates),
    },
  })
}

/** Requisitions per display status (lowercase keys, e.g. `enquiry_created`,
 *  plus `all`), using the same search and dates as the list. */
export function getPurchaseRequisitionCounts(
  search?: string,
  dates: DateRangeParams = {},
): Promise<ApiEnvelope<Record<string, number>>> {
  return apiRequest('/api/v1/purchase-requisitions/counts', {
    query: { ...(search ? { search } : {}), ...dateRangeQuery(dates) },
  })
}

export function getPurchaseRequisition(id: number): Promise<ApiEnvelope<ApiPurchaseRequisition>> {
  return apiRequest(`/api/v1/purchase-requisitions/${id}`)
}

export function createPurchaseRequisition(
  payload: CreatePurchaseRequisitionPayload,
): Promise<ApiEnvelope<ApiPurchaseRequisition>> {
  return apiRequest('/api/v1/purchase-requisitions', { method: 'POST', body: payload })
}

export function updatePurchaseRequisition(
  id: number,
  payload: UpdatePurchaseRequisitionPayload & { updated_at?: string },
): Promise<ApiEnvelope<ApiPurchaseRequisition>> {
  return apiRequest(`/api/v1/purchase-requisitions/${id}`, { method: 'PUT', body: payload })
}

export function deletePurchaseRequisition(id: number): Promise<void> {
  return apiRequest(`/api/v1/purchase-requisitions/${id}`, { method: 'DELETE' })
}

export function approvePurchaseRequisition(
  id: number,
): Promise<ApiEnvelope<ApiPurchaseRequisition>> {
  return apiRequest(`/api/v1/purchase-requisitions/${id}/approve`, { method: 'POST' })
}

export function rejectPurchaseRequisition(
  id: number,
  remarks?: string,
): Promise<ApiEnvelope<ApiPurchaseRequisition>> {
  return apiRequest(`/api/v1/purchase-requisitions/${id}/reject`, {
    method: 'POST',
    body: { remarks },
  })
}
