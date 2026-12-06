import { apiRequest } from '@/api/client'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type { ApiLabourCost, LabourCostPayload } from '@/types/api/production'

export interface LabourCostListParams {
  page?: number
  perPage?: number
  year?: number
}

export const listLabourCosts = (
  params: LabourCostListParams = {},
): Promise<PaginatedEnvelope<ApiLabourCost>> =>
  apiRequest('/api/v1/labour-cost-per-kg', {
    query: { page: params.page ?? 1, per_page: params.perPage ?? 20, year: params.year },
  })

export const createLabourCost = (payload: LabourCostPayload): Promise<ApiEnvelope<ApiLabourCost>> =>
  apiRequest('/api/v1/labour-cost-per-kg', { method: 'POST', body: payload })

export const updateLabourCost = (
  id: number,
  payload: LabourCostPayload,
): Promise<ApiEnvelope<ApiLabourCost>> =>
  apiRequest(`/api/v1/labour-cost-per-kg/${id}`, { method: 'PUT', body: payload })

export const deleteLabourCost = (id: number): Promise<void> =>
  apiRequest(`/api/v1/labour-cost-per-kg/${id}`, { method: 'DELETE' })
