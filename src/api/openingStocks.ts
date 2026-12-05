import { apiRequest } from '@/api/client'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type { ApiOpeningStock, CreateOpeningStockPayload } from '@/types/api/inventory'

/** One page of the list; dates narrow it on ERP-BE (`from_date` / `to_date`). */
export interface DatedPageParams {
  page?: number
  perPage?: number
  fromDate?: string
  toDate?: string
}

export function listOpeningStocks(
  params: DatedPageParams = {},
): Promise<PaginatedEnvelope<ApiOpeningStock>> {
  return apiRequest('/api/v1/opening-stocks', {
    query: {
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      ...(params.fromDate ? { from_date: params.fromDate } : {}),
      ...(params.toDate ? { to_date: params.toDate } : {}),
    },
  })
}

export function getOpeningStock(id: number): Promise<ApiEnvelope<ApiOpeningStock>> {
  return apiRequest(`/api/v1/opening-stocks/${id}`)
}

export function createOpeningStock(
  payload: CreateOpeningStockPayload,
): Promise<ApiEnvelope<ApiOpeningStock>> {
  return apiRequest('/api/v1/opening-stocks', { method: 'POST', body: payload })
}

// Reverses the stock this entry posted; ERP-BE refuses when any of it has since
// been consumed, so the whole entry is kept intact rather than half-undone.
export function deleteOpeningStock(id: number): Promise<void> {
  return apiRequest(`/api/v1/opening-stocks/${id}`, { method: 'DELETE' })
}
