import { apiRequest } from '@/api/client'
import { dateRangeQuery } from '@/api/dateRange'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type { ApiSalesQuotation, SalesQuotationPayload } from '@/types/api/sales'
import type { SalesListParams } from './salesEnquiries'

export function listSalesQuotations(
  params: SalesListParams = {},
): Promise<PaginatedEnvelope<ApiSalesQuotation>> {
  return apiRequest('/api/v1/sales-quotations', {
    query: {
      ...dateRangeQuery(params),
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      ...(params.status ? { status: params.status } : {}),
      ...(params.search ? { search: params.search } : {}),
    },
  })
}

export function getSalesQuotation(id: number): Promise<ApiEnvelope<ApiSalesQuotation>> {
  return apiRequest(`/api/v1/sales-quotations/${id}`)
}

export function createSalesQuotation(
  payload: SalesQuotationPayload,
): Promise<ApiEnvelope<ApiSalesQuotation>> {
  return apiRequest('/api/v1/sales-quotations', { method: 'POST', body: payload })
}

export function createSalesQuotationFromEnquiry(
  enquiryId: number,
  payload: SalesQuotationPayload,
): Promise<ApiEnvelope<ApiSalesQuotation>> {
  return apiRequest(`/api/v1/sales-quotations/from-enquiry/${enquiryId}`, {
    method: 'POST',
    body: payload,
  })
}

export function updateSalesQuotation(
  id: number,
  payload: SalesQuotationPayload,
): Promise<ApiEnvelope<ApiSalesQuotation>> {
  return apiRequest(`/api/v1/sales-quotations/${id}`, { method: 'PUT', body: payload })
}

export function deleteSalesQuotation(id: number): Promise<ApiEnvelope<null>> {
  return apiRequest(`/api/v1/sales-quotations/${id}`, { method: 'DELETE' })
}

export function acceptSalesQuotation(id: number): Promise<ApiEnvelope<ApiSalesQuotation>> {
  return apiRequest(`/api/v1/sales-quotations/${id}/accept`, { method: 'POST' })
}

export function rejectSalesQuotation(
  id: number,
  reason: string | null,
): Promise<ApiEnvelope<ApiSalesQuotation>> {
  return apiRequest(`/api/v1/sales-quotations/${id}/reject`, {
    method: 'POST',
    body: { reason },
  })
}

export function reviseSalesQuotation(id: number): Promise<ApiEnvelope<ApiSalesQuotation>> {
  return apiRequest(`/api/v1/sales-quotations/${id}/revise`, { method: 'POST' })
}
