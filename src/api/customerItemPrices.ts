import { apiRequest } from '@/api/client'
import { dateRangeQuery } from '@/api/dateRange'
import type { DateRangeParams } from '@/api/dateRange'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type {
  ApiCustomerItemPrice,
  CustomerItemPricePayload,
  CustomerItemPriceUpdatePayload,
} from '@/types/api/sales'

/** The dates filter on when a price starts (`effective_from`). */
export interface CustomerItemPriceListParams extends DateRangeParams {
  page?: number
  perPage?: number
  itemId?: string
  partyId?: string
}

/** Newest price first. */
export const listCustomerItemPrices = (
  params: CustomerItemPriceListParams = {},
): Promise<PaginatedEnvelope<ApiCustomerItemPrice>> =>
  apiRequest('/api/v1/customer-item-prices', {
    query: {
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      item_id: params.itemId,
      party_id: params.partyId,
      ...dateRangeQuery(params),
    },
  })

export const createCustomerItemPrice = (
  payload: CustomerItemPricePayload,
): Promise<ApiEnvelope<ApiCustomerItemPrice>> =>
  apiRequest('/api/v1/customer-item-prices', { method: 'POST', body: payload })

export const updateCustomerItemPrice = (
  id: number,
  payload: CustomerItemPriceUpdatePayload,
): Promise<ApiEnvelope<ApiCustomerItemPrice>> =>
  apiRequest(`/api/v1/customer-item-prices/${id}`, { method: 'PUT', body: payload })

export const deleteCustomerItemPrice = (id: number): Promise<void> =>
  apiRequest(`/api/v1/customer-item-prices/${id}`, { method: 'DELETE' })
