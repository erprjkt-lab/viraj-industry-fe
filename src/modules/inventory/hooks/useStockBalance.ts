import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getStockBalance, getStockBalancesBatch } from '@/api/stock'
import type { ApiItemStockBalance } from '@/types/api/masters'
import { useLocations } from './useLocations'

export interface StockBalanceRow {
  itemId: string
  locationId: string
  locationName: string
  batchNo: string
  heatNo: string
  serialNo: string
  qty: number
  avgRate: number | null
}

function toRow(api: ApiItemStockBalance, locationNameById: Map<string, string>): StockBalanceRow {
  const locationId = String(api.location_id)
  return {
    itemId: String(api.item_id),
    locationId,
    locationName: api.location_name ?? locationNameById.get(locationId) ?? locationId,
    batchNo: api.batch_no,
    heatNo: api.heat_no,
    serialNo: api.serial_no,
    qty: Number(api.qty),
    avgRate: api.avg_rate != null ? Number(api.avg_rate) : null,
  }
}

export function useStockBalance(itemId: string | undefined) {
  const query = useQuery({
    queryKey: ['stock-balance', itemId],
    queryFn: async () => (await getStockBalance({ item_id: Number(itemId) })).data,
    enabled: !!itemId,
  })
  const rows = Array.isArray(query.data) ? query.data : []
  // ERP-BE sends location_name with each lot; the location list is fetched
  // only to label lots from a server too old to send it.
  const { data: locations } = useLocations(1, 100, {
    enabled: rows.some(row => row.location_name === undefined),
  })
  const locationNameById = new Map(locations.map(l => [l.id, l.name]))
  return { data: rows.map(row => toRow(row, locationNameById)), isLoading: query.isLoading }
}

const NO_LOCATIONS = new Map<string, string>()

/** Lots for every line of a multi-item form in one request, instead of one per
 *  line. Lives under the `stock-balance` root, so stock-moving mutations that
 *  invalidate it refresh these too. */
export function useStockBalances(itemIds: (string | undefined)[]) {
  const ids = [...new Set(itemIds.filter((id): id is string => !!id))].sort()
  const query = useQuery({
    queryKey: ['stock-balance', 'batch', ids],
    queryFn: async () => (await getStockBalancesBatch(ids.map(Number))).data,
    enabled: ids.length > 0,
    // Adding a line keeps the other lines' lots on screen while the new set loads.
    placeholderData: keepPreviousData,
  })
  const byItem = query.data ?? {}
  return {
    rowsFor: (itemId: string | undefined): StockBalanceRow[] =>
      itemId ? (byItem[itemId] ?? []).map(row => toRow(row, NO_LOCATIONS)) : [],
    // Only the line(s) whose item isn't in the loaded result are still waiting.
    isLoadingFor: (itemId: string | undefined) =>
      !!itemId && query.isFetching && !(itemId in byItem),
  }
}
