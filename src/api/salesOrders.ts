import { apiRequest } from '@/api/client'
import { dateRangeQuery } from '@/api/dateRange'
import type { ApiEnvelope, ItemListParams, PaginatedEnvelope } from '@/types/api'
import type {
  ApiSalesOrder,
  ApiSalesOrderItemRow,
  SalesOrderFromQuotationPayload,
  SalesOrderPayload,
} from '@/types/api/sales'
import type { SalesListParams } from './salesEnquiries'

export function listSalesOrders(
  params: SalesListParams = {},
): Promise<PaginatedEnvelope<ApiSalesOrder>> {
  return apiRequest('/api/v1/sales-orders', {
    query: {
      ...dateRangeQuery(params),
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      ...(params.status ? { status: params.status } : {}),
      ...(params.search ? { search: params.search } : {}),
    },
  })
}

export function getSalesOrder(id: number): Promise<ApiEnvelope<ApiSalesOrder>> {
  return apiRequest(`/api/v1/sales-orders/${id}`)
}

export function createSalesOrder(payload: SalesOrderPayload): Promise<ApiEnvelope<ApiSalesOrder>> {
  return apiRequest('/api/v1/sales-orders', { method: 'POST', body: payload })
}

export function createSalesOrderFromQuotation(
  quotationId: number,
  payload: SalesOrderFromQuotationPayload,
): Promise<ApiEnvelope<ApiSalesOrder>> {
  return apiRequest(`/api/v1/sales-orders/from-quotation/${quotationId}`, {
    method: 'POST',
    body: payload,
  })
}

export function updateSalesOrder(
  id: number,
  payload: SalesOrderPayload,
): Promise<ApiEnvelope<ApiSalesOrder>> {
  return apiRequest(`/api/v1/sales-orders/${id}`, { method: 'PUT', body: payload })
}

export function deleteSalesOrder(id: number): Promise<ApiEnvelope<null>> {
  return apiRequest(`/api/v1/sales-orders/${id}`, { method: 'DELETE' })
}

export function approveSalesOrder(id: number): Promise<ApiEnvelope<ApiSalesOrder>> {
  return apiRequest(`/api/v1/sales-orders/${id}/approve`, { method: 'POST' })
}

export function cancelSalesOrder(
  id: number,
  reason: string | null,
): Promise<ApiEnvelope<ApiSalesOrder>> {
  return apiRequest(`/api/v1/sales-orders/${id}/cancel`, { method: 'POST', body: { reason } })
}

export interface SalesOrderItemListParams extends ItemListParams {
  /** Narrows to the lines for one item (BE filter: item_id). */
  itemId?: string
  partyId?: string
  salesOrderId?: string
  /** Adds each line's job card quantities, `remaining_qty` among them. */
  withJobCardQty?: boolean
}

const itemListQuery = (params: SalesOrderItemListParams) => ({
  ...dateRangeQuery(params),
  page: params.page ?? 1,
  per_page: params.perPage ?? 20,
  ...(params.status ? { status: params.status } : {}),
  ...(params.itemId ? { item_id: params.itemId } : {}),
  ...(params.partyId ? { party_id: params.partyId } : {}),
  ...(params.salesOrderId ? { sales_order_id: params.salesOrderId } : {}),
  ...(params.search ? { search: params.search } : {}),
  ...(params.withJobCardQty ? { with_job_card_qty: 1 } : {}),
})

// Flat one-row-per-order-line listing (joined with order, customer, item and UOM).
export function listSalesOrderItems(
  params: SalesOrderItemListParams = {},
): Promise<PaginatedEnvelope<ApiSalesOrderItemRow>> {
  return apiRequest('/api/v1/sales-order-items', { query: itemListQuery(params) })
}

/** Same lines with job card / produced / pending qty, counted over job cards
 *  created against the sales order line. Search matches order no. or party. */
export function listSalesOrderProductionStatus(
  params: SalesOrderItemListParams = {},
): Promise<PaginatedEnvelope<ApiSalesOrderItemRow>> {
  return apiRequest('/api/v1/sales-order-items/production-status', {
    query: itemListQuery(params),
  })
}
