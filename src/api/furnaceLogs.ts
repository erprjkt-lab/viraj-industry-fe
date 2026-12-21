import { apiRequest } from '@/api/client'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type {
  ApiFurnaceHeatCount,
  ApiFurnaceLog,
  ApiPouringStatus,
  FurnaceLogPayload,
} from '@/types/api/production'

export interface FurnaceLogListParams {
  page?: number
  perPage?: number
  /** Heat code, matched on ERP-BE. */
  search?: string
  furnaceId?: string
  fromDate?: string
  toDate?: string
}

export function listFurnaceLogs(
  params: FurnaceLogListParams = {},
): Promise<PaginatedEnvelope<ApiFurnaceLog>> {
  return apiRequest('/api/v1/furnace-logs', {
    query: {
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      // ERP-BE names this window date_from / date_to, not from_date / to_date.
      ...(params.search ? { search: params.search } : {}),
      ...(params.furnaceId ? { furnace_id: params.furnaceId } : {}),
      ...(params.fromDate ? { date_from: params.fromDate } : {}),
      ...(params.toDate ? { date_to: params.toDate } : {}),
    },
  })
}

export function getFurnaceHeatCount(
  furnaceId: number | string,
): Promise<ApiEnvelope<ApiFurnaceHeatCount>> {
  return apiRequest('/api/v1/furnace-logs/heat-count', { query: { furnace_id: furnaceId } })
}

export function getPouringStatus(
  itemId: number | string,
): Promise<ApiEnvelope<ApiPouringStatus[]>> {
  return apiRequest('/api/v1/furnace-logs/pouring-status', { query: { item_id: itemId } })
}

export function createFurnaceLog(payload: FurnaceLogPayload): Promise<ApiEnvelope<ApiFurnaceLog>> {
  return apiRequest('/api/v1/furnace-logs', { method: 'POST', body: payload })
}

/** Upserts only the rows sent; rows left out are kept as they are. */
export function updateFurnaceLog(
  id: number,
  payload: FurnaceLogPayload,
): Promise<ApiEnvelope<ApiFurnaceLog>> {
  return apiRequest(`/api/v1/furnace-logs/${id}`, { method: 'PUT', body: payload })
}

export function deleteFurnaceLogItem(logId: number, itemId: number): Promise<void> {
  return apiRequest(`/api/v1/furnace-logs/${logId}/items/${itemId}`, { method: 'DELETE' })
}

export const furnaceLogPdfPath = (logId: number | string) => `/api/v1/furnace-logs/${logId}/pdf`

/** One sheet for any heats picked on the list; ids go as a comma list (`ids=12,15`). */
export const furnaceHeatsPdfPath = '/api/v1/furnace-logs/heats/pdf'
