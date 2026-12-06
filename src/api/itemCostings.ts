import { apiRequest } from '@/api/client'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type { ApiItemCosting, ItemCostingPayload } from '@/types/api/production'

export interface ItemCostingListParams {
  page?: number
  perPage?: number
  /** Item name or code, matched on ERP-BE. */
  search?: string
}

export const listItemCostings = (
  params: ItemCostingListParams = {},
): Promise<PaginatedEnvelope<ApiItemCosting>> =>
  apiRequest('/api/v1/item-costings', {
    query: { page: params.page ?? 1, per_page: params.perPage ?? 20, search: params.search },
  })

export const createItemCosting = (
  payload: ItemCostingPayload,
): Promise<ApiEnvelope<ApiItemCosting>> =>
  apiRequest('/api/v1/item-costings', { method: 'POST', body: payload })

/** Upserts the rows sent; rows left out stay — remove them with deleteItemCostingRow. */
export const updateItemCosting = (
  id: number,
  payload: ItemCostingPayload,
): Promise<ApiEnvelope<ApiItemCosting>> =>
  apiRequest(`/api/v1/item-costings/${id}`, { method: 'PUT', body: payload })

export const deleteItemCosting = (id: number): Promise<void> =>
  apiRequest(`/api/v1/item-costings/${id}`, { method: 'DELETE' })

export const deleteItemCostingRow = (costingId: number, rowId: number): Promise<void> =>
  apiRequest(`/api/v1/item-costings/${costingId}/items/${rowId}`, { method: 'DELETE' })
