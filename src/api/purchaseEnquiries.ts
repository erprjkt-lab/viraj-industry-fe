import { apiRequest } from '@/api/client'
import { dateRangeQuery } from '@/api/dateRange'
import type { ApiEnvelope, ItemListParams, PaginatedEnvelope } from '@/types/api'
import type {
  ApiPurchaseEnquiry,
  ApiPurchaseEnquiryItemRow,
  ApiPurchaseOrder,
  ApiQuotationComparisonRow,
  PurchaseEnquiryFromRequisitionsPayload,
  PurchaseEnquiryManualPayload,
  PurchaseEnquiryUpdatePayload,
  SelectSupplierPayload,
} from '@/types/api/procurement'

export function getPurchaseEnquiry(id: number): Promise<ApiEnvelope<ApiPurchaseEnquiry>> {
  return apiRequest(`/api/v1/purchase-enquiries/${id}`)
}

export function createPurchaseEnquiryManual(
  payload: PurchaseEnquiryManualPayload,
): Promise<ApiEnvelope<ApiPurchaseEnquiry>> {
  return apiRequest('/api/v1/purchase-enquiries', { method: 'POST', body: payload })
}

export function createPurchaseEnquiryFromRequisitions(
  payload: PurchaseEnquiryFromRequisitionsPayload,
): Promise<ApiEnvelope<ApiPurchaseEnquiry>> {
  return apiRequest('/api/v1/purchase-enquiries/from-requisitions', {
    method: 'POST',
    body: payload,
  })
}

export function updatePurchaseEnquiry(
  id: number,
  payload: PurchaseEnquiryUpdatePayload,
): Promise<ApiEnvelope<ApiPurchaseEnquiry>> {
  return apiRequest(`/api/v1/purchase-enquiries/${id}`, { method: 'PUT', body: payload })
}

export function deletePurchaseEnquiry(id: number): Promise<void> {
  return apiRequest(`/api/v1/purchase-enquiries/${id}`, { method: 'DELETE' })
}

export function getQuotationComparison(
  id: number,
): Promise<ApiEnvelope<ApiQuotationComparisonRow[]>> {
  return apiRequest(`/api/v1/purchase-enquiries/${id}/quotation-comparison`)
}

export function selectSupplierForEnquiry(
  id: number,
  payload: SelectSupplierPayload,
): Promise<ApiEnvelope<ApiPurchaseEnquiry>> {
  return apiRequest(`/api/v1/purchase-enquiries/${id}/select-supplier`, {
    method: 'POST',
    body: payload,
  })
}

export function createPurchaseOrderFromEnquiry(
  id: number,
  force = false,
): Promise<ApiEnvelope<ApiPurchaseOrder>> {
  return apiRequest(`/api/v1/purchase-enquiries/${id}/create-purchase-order`, {
    method: 'POST',
    body: { force },
  })
}

// Flat one-row-per-enquiry-line listing (joined with enquiry, item and UOM).
export function listPurchaseEnquiryItems(
  params: ItemListParams = {},
): Promise<PaginatedEnvelope<ApiPurchaseEnquiryItemRow>> {
  return apiRequest('/api/v1/purchase-enquiry-items', {
    query: {
      ...dateRangeQuery(params),
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      ...(params.status ? { status: params.status } : {}),
      ...(params.search ? { search: params.search } : {}),
    },
  })
}

/** Enquiry lines per enquiry status (lowercase keys, plus `all`), with the same
 *  search and dates as the listing but never its status filter. */
export function getPurchaseEnquiryItemCounts(
  params: Pick<ItemListParams, 'search' | 'fromDate' | 'toDate'> = {},
): Promise<ApiEnvelope<Record<string, number>>> {
  return apiRequest('/api/v1/purchase-enquiry-items/counts', {
    query: {
      ...dateRangeQuery(params),
      ...(params.search ? { search: params.search } : {}),
    },
  })
}
