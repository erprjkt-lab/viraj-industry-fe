import { apiRequest } from '@/api/client'
import { dateRangeQuery } from '@/api/dateRange'
import type { ApiEnvelope, ItemListParams, PaginatedEnvelope } from '@/types/api'
import type {
  ApiPurchaseOrder,
  ApiPurchaseOrderItemRow,
  PurchaseOrderPayload,
  PurchaseOrderUpdatePayload,
} from '@/types/api/procurement'

export function getPurchaseOrder(id: number): Promise<ApiEnvelope<ApiPurchaseOrder>> {
  return apiRequest(`/api/v1/purchase-orders/${id}`)
}

export function createPurchaseOrder(
  payload: PurchaseOrderPayload,
): Promise<ApiEnvelope<ApiPurchaseOrder>> {
  return apiRequest('/api/v1/purchase-orders', { method: 'POST', body: payload })
}

export function updatePurchaseOrder(
  id: number,
  payload: PurchaseOrderUpdatePayload & { updated_at?: string },
): Promise<ApiEnvelope<ApiPurchaseOrder>> {
  return apiRequest(`/api/v1/purchase-orders/${id}`, { method: 'PUT', body: payload })
}

/** `pendingOnly` is ERP-BE's "still needs receiving" filter: approved/sent/partially
 *  received POs whose line has received_qty < ordered_qty — what GRN receives against. */
export interface PurchaseOrderItemListParams extends ItemListParams {
  supplierId?: string | null
  /** One PO's lines (ERP-BE filter: purchase_order_id). */
  purchaseOrderId?: string
  pendingOnly?: boolean
  /** PO number, item code or item name (ERP-BE PurchaseOrderItemRepository). */
  search?: string
}

// Flat one-row-per-PO-line listing (joined with PO, supplier, item and UOM).
export function listPurchaseOrderItems(
  params: PurchaseOrderItemListParams = {},
): Promise<PaginatedEnvelope<ApiPurchaseOrderItemRow>> {
  return apiRequest('/api/v1/purchase-order-items', {
    query: {
      ...dateRangeQuery(params),
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      ...(params.status ? { status: params.status } : {}),
      ...(params.supplierId ? { supplier_id: params.supplierId } : {}),
      ...(params.purchaseOrderId ? { purchase_order_id: params.purchaseOrderId } : {}),
      ...(params.pendingOnly ? { pending_only: 1 } : {}),
      ...(params.search ? { search: params.search } : {}),
    },
  })
}

export function approvePurchaseOrder(id: number): Promise<ApiEnvelope<ApiPurchaseOrder>> {
  return apiRequest(`/api/v1/purchase-orders/${id}/approve`, { method: 'POST' })
}
