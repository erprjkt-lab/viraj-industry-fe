import { apiRequest } from '@/api/client'
import { dateRangeQuery } from '@/api/dateRange'
import type { ApiEnvelope, ItemListParams, PaginatedEnvelope } from '@/types/api'
import type {
  ApiGrn,
  ApiGrnItem,
  ApiGrnItemRow,
  GrnPayload,
  GrnUpdatePayload,
  QcResultPayload,
} from '@/types/api/procurement'

export function getGrn(id: number): Promise<ApiEnvelope<ApiGrn>> {
  return apiRequest(`/api/v1/grn/${id}`)
}

export function createGrn(payload: GrnPayload): Promise<ApiEnvelope<ApiGrn>> {
  return apiRequest('/api/v1/grn', { method: 'POST', body: payload })
}

export function updateGrn(
  id: number,
  payload: GrnUpdatePayload & { updated_at?: string },
): Promise<ApiEnvelope<ApiGrn>> {
  return apiRequest(`/api/v1/grn/${id}`, { method: 'PUT', body: payload })
}

export function cancelGrn(id: number): Promise<ApiEnvelope<ApiGrn>> {
  return apiRequest(`/api/v1/grn/${id}/cancel`, { method: 'POST' })
}

export function saveGrnItemQc(
  grnItemId: number,
  payload: QcResultPayload,
): Promise<ApiEnvelope<ApiGrnItem>> {
  return apiRequest(`/api/v1/grn-items/${grnItemId}/qc`, { method: 'PATCH', body: payload })
}

// Flat one-row-per-GRN-line listing (joined with GRN, supplier, PO, item and location).
export type GrnItemListParams = ItemListParams & {
  itemType?: number
  supplierId?: string
  /** Only lines with accepted qty still to bill (ERP-BE `pending_billing`). */
  pendingBilling?: boolean
}

export function listGrnItems(
  params: GrnItemListParams = {},
): Promise<PaginatedEnvelope<ApiGrnItemRow>> {
  return apiRequest('/api/v1/grn-items', {
    query: {
      ...dateRangeQuery(params),
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      ...(params.status ? { line_status: params.status } : {}),
      ...(params.itemType ? { item_type: params.itemType } : {}),
      ...(params.supplierId ? { supplier_id: params.supplierId } : {}),
      ...(params.search ? { search: params.search } : {}),
      ...(params.pendingBilling ? { pending_billing: 1 } : {}),
    },
  })
}
