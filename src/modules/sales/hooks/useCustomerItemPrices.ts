import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createCustomerItemPrice,
  deleteCustomerItemPrice,
  listCustomerItemPrices,
  updateCustomerItemPrice,
} from '@/api/customerItemPrices'
import type { CustomerItemPriceListParams } from '@/api/customerItemPrices'
import type { ApiCustomerItemPrice, CustomerItemPricePayload } from '@/types/api/sales'
import type { CustomerItemPrice } from '@/types/sales'

const KEY = ['customer-item-prices']

function toCustomerItemPrice(api: ApiCustomerItemPrice): CustomerItemPrice {
  return {
    id: String(api.id),
    partyId: String(api.party_id),
    partyName: api.party_name ?? undefined,
    itemId: String(api.item_id),
    itemCode: api.item_code ?? undefined,
    itemName: api.item_name ?? undefined,
    rate: Number(api.rate),
    effectiveFrom: api.effective_from,
    effectiveTo: api.effective_to ?? undefined,
    status: api.price_status,
    isLatest: api.is_latest,
    remark: api.remark ?? undefined,
  }
}

export function useCustomerItemPrices(params: CustomerItemPriceListParams) {
  const query = useQuery({
    queryKey: [...KEY, params],
    queryFn: () => listCustomerItemPrices(params),
    placeholderData: keepPreviousData,
  })
  return {
    data: (query.data?.data ?? []).map(toCustomerItemPrice),
    meta: query.data?.meta,
    isLoading: query.isLoading,
  }
}

/** The newest price of one customer + item. Loads nothing until both are known. */
export function useLatestCustomerItemPrice(partyId?: string, itemId?: string) {
  const params = { partyId, itemId, perPage: 1 }
  const query = useQuery({
    queryKey: [...KEY, params],
    queryFn: () => listCustomerItemPrices(params),
    enabled: !!partyId && !!itemId,
  })
  const latest = query.data?.data[0]
  return {
    data: latest ? toCustomerItemPrice(latest) : undefined,
    isSuccess: query.isSuccess,
  }
}

export function useSaveCustomerItemPrice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id?: string; payload: CustomerItemPricePayload }) => {
      if (!id) return createCustomerItemPrice(payload)
      const { rate, effective_from, remark } = payload
      return updateCustomerItemPrice(Number(id), { rate, effective_from, remark })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}

export function useDeleteCustomerItemPrice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteCustomerItemPrice(Number(id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}
