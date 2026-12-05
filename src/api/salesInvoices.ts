import { apiRequest } from '@/api/client'
import { dateRangeQuery } from '@/api/dateRange'
import type { ApiEnvelope, ItemListParams, PaginatedEnvelope } from '@/types/api'
import type {
  ApiSalesInvoice,
  ApiSalesInvoiceItemRow,
  SalesInvoiceFromChallanPayload,
  SalesInvoicePayload,
} from '@/types/api/sales'

export interface SalesInvoiceListParams {
  fromDate?: string
  toDate?: string
  page?: number
  perPage?: number
  status?: string | null
  partyId?: string | null
  /** Matched on ERP-BE (invoice no., party name, …). */
  search?: string
}

export function listSalesInvoices(
  params: SalesInvoiceListParams = {},
): Promise<PaginatedEnvelope<ApiSalesInvoice>> {
  return apiRequest('/api/v1/sales-invoices', {
    query: {
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      ...(params.status ? { status: params.status } : {}),
      ...(params.partyId ? { party_id: params.partyId } : {}),
      ...dateRangeQuery(params),
      ...(params.search ? { search: params.search } : {}),
    },
  })
}

export function getSalesInvoice(id: number): Promise<ApiEnvelope<ApiSalesInvoice>> {
  return apiRequest(`/api/v1/sales-invoices/${id}`)
}

export function createSalesInvoice(
  payload: SalesInvoicePayload,
): Promise<ApiEnvelope<ApiSalesInvoice>> {
  return apiRequest('/api/v1/sales-invoices', { method: 'POST', body: payload })
}

export function createSalesInvoiceFromChallan(
  payload: SalesInvoiceFromChallanPayload,
): Promise<ApiEnvelope<ApiSalesInvoice>> {
  return apiRequest('/api/v1/sales-invoices/from-challan', { method: 'POST', body: payload })
}

export function postSalesInvoice(id: number): Promise<ApiEnvelope<ApiSalesInvoice>> {
  return apiRequest(`/api/v1/sales-invoices/${id}/post`, { method: 'POST' })
}

export function cancelSalesInvoice(id: number): Promise<ApiEnvelope<ApiSalesInvoice>> {
  return apiRequest(`/api/v1/sales-invoices/${id}/cancel`, { method: 'POST' })
}

export function deleteSalesInvoice(id: number): Promise<ApiEnvelope<null>> {
  return apiRequest(`/api/v1/sales-invoices/${id}`, { method: 'DELETE' })
}

// Flat one-row-per-invoice-line listing (joined with invoice, customer, item and UOM).
export function listSalesInvoiceItems(
  params: ItemListParams = {},
): Promise<PaginatedEnvelope<ApiSalesInvoiceItemRow>> {
  return apiRequest('/api/v1/sales-invoice-items', {
    query: {
      ...dateRangeQuery(params),
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      ...(params.status ? { status: params.status } : {}),
    },
  })
}
