import { apiRequest } from '@/api/client'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type { ApiStockTransfer, CreateStockTransferPayload } from '@/types/api/inventory'
import type { DatedPageParams } from './openingStocks'

export function listStockTransfers(
  params: DatedPageParams = {},
): Promise<PaginatedEnvelope<ApiStockTransfer>> {
  return apiRequest('/api/v1/stock-transfers', {
    query: {
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      ...(params.fromDate ? { from_date: params.fromDate } : {}),
      ...(params.toDate ? { to_date: params.toDate } : {}),
    },
  })
}

export function getStockTransfer(id: number): Promise<ApiEnvelope<ApiStockTransfer>> {
  return apiRequest(`/api/v1/stock-transfers/${id}`)
}

export function createStockTransfer(
  payload: CreateStockTransferPayload,
): Promise<ApiEnvelope<ApiStockTransfer>> {
  return apiRequest('/api/v1/stock-transfers', { method: 'POST', body: payload })
}

// Reverses both legs (OUT of the source, IN to the destination) in one go.
export function deleteStockTransfer(id: number): Promise<void> {
  return apiRequest(`/api/v1/stock-transfers/${id}`, { method: 'DELETE' })
}
