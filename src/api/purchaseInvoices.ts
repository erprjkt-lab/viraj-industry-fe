import { apiRequest } from '@/api/client'
import { dateRangeQuery } from '@/api/dateRange'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type {
  ApiPurchaseInvoice,
  PurchaseInvoiceFromGrnPayload,
  PurchaseInvoicePayload,
} from '@/types/api/procurement'

export interface PurchaseInvoiceListParams {
  fromDate?: string
  toDate?: string
  page?: number
  perPage?: number
  status?: string | null
  /** Matched on ERP-BE (invoice no., party name, …). */
  search?: string
}

export function listPurchaseInvoices(
  params: PurchaseInvoiceListParams = {},
): Promise<PaginatedEnvelope<ApiPurchaseInvoice>> {
  return apiRequest('/api/v1/purchase-invoices', {
    query: {
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      ...(params.status ? { status: params.status } : {}),
      ...dateRangeQuery(params),
      ...(params.search ? { search: params.search } : {}),
    },
  })
}

export function getPurchaseInvoice(id: number): Promise<ApiEnvelope<ApiPurchaseInvoice>> {
  return apiRequest(`/api/v1/purchase-invoices/${id}`)
}

export function createPurchaseInvoice(
  payload: PurchaseInvoicePayload,
): Promise<ApiEnvelope<ApiPurchaseInvoice>> {
  return apiRequest('/api/v1/purchase-invoices', { method: 'POST', body: payload })
}

export function createPurchaseInvoiceFromGrn(
  payload: PurchaseInvoiceFromGrnPayload,
): Promise<ApiEnvelope<ApiPurchaseInvoice>> {
  return apiRequest('/api/v1/purchase-invoices/from-grn', { method: 'POST', body: payload })
}

export function postPurchaseInvoice(id: number): Promise<ApiEnvelope<ApiPurchaseInvoice>> {
  return apiRequest(`/api/v1/purchase-invoices/${id}/post`, { method: 'POST' })
}

export function cancelPurchaseInvoice(id: number): Promise<ApiEnvelope<ApiPurchaseInvoice>> {
  return apiRequest(`/api/v1/purchase-invoices/${id}/cancel`, { method: 'POST' })
}

export function deletePurchaseInvoice(id: number): Promise<ApiEnvelope<null>> {
  return apiRequest(`/api/v1/purchase-invoices/${id}`, { method: 'DELETE' })
}
