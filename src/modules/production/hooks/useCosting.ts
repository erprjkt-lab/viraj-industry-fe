import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createItemCosting,
  deleteItemCosting,
  deleteItemCostingRow,
  listItemCostings,
  updateItemCosting,
} from '@/api/itemCostings'
import type { ItemCostingListParams } from '@/api/itemCostings'
import {
  createLabourCost,
  deleteLabourCost,
  listLabourCosts,
  updateLabourCost,
} from '@/api/labourCosts'
import type { LabourCostListParams } from '@/api/labourCosts'
import type {
  ApiItemCosting,
  ApiLabourCost,
  ItemCostingPayload,
  LabourCostPayload,
} from '@/types/api/production'
import type { ItemCosting, LabourCost } from '@/types/production'

/** ERP-BE's row formula, mirrored for the live preview while typing. */
export function rowCosting(rate = 0, useMaterial = 0, batch = 0): number {
  return batch > 0 ? (rate * useMaterial) / batch : 0
}

/**
 * A fixed ₹/kg row (Light, Labour, Clean Cost… in the costing sheet) has no
 * formula of its own. ERP-BE only knows rate × use ÷ batch, so it is stored as
 * rate = amount with use = batch = 1 — and read back as fixed from that shape.
 */
export const isFixedRow = (row: { batch: number; useMaterial: number }) =>
  row.batch === 1 && row.useMaterial === 1

export interface CostingTemplateRow {
  materialName: string
  rate: number
  fixed?: boolean
  /** Only where the sheet uses its own batch instead of the costing's. */
  batch?: number
  useMaterial?: number
}

/**
 * The rows of the "costing of pattern of pcs" sheet, so a new costing starts
 * from the familiar list. Runner and Cold Core have multi-step formulas there
 * that ERP-BE can't express, so they come in as fixed amounts to fill in.
 */
export const COSTING_TEMPLATE: CostingTemplateRow[] = [
  { materialName: 'Scrap / Iron Chips', rate: 38.5, fixed: true },
  { materialName: 'Scrap Burn', rate: 0, fixed: true },
  { materialName: 'Light', rate: 7.1, fixed: true },
  { materialName: 'Carbon', rate: 28, useMaterial: 0 },
  { materialName: 'Silicon', rate: 105, useMaterial: 0 },
  { materialName: 'Manganese', rate: 86, useMaterial: 0.8 },
  { materialName: 'Anoclean', rate: 165, useMaterial: 0.3 },
  { materialName: 'Slag', rate: 17, useMaterial: 2 },
  { materialName: 'Labour', rate: 7, fixed: true },
  { materialName: 'Bentonite', rate: 5.75, batch: 300, useMaterial: 2.5 },
  { materialName: 'Luster', rate: 24, batch: 300, useMaterial: 1.2 },
  { materialName: 'Runner', rate: 0, fixed: true },
  { materialName: 'Clean Cost', rate: 1.15, fixed: true },
  { materialName: 'Transport', rate: 0, fixed: true },
  { materialName: 'Office Charge', rate: 0.5, fixed: true },
  { materialName: 'Cold Core', rate: 0, fixed: true },
  { materialName: 'Amine Gas', rate: 0, fixed: true },
  { materialName: 'Grinder', rate: 2, fixed: true },
]

function toLabourCost(api: ApiLabourCost): LabourCost {
  return {
    id: String(api.id),
    entryDate: api.entry_date,
    month: api.month,
    year: api.year,
    totalCasting: Number(api.total_casting),
    totalSalary: Number(api.total_salary),
    costPerKg: api.cost_per_kg != null ? Number(api.cost_per_kg) : undefined,
  }
}

function toItemCosting(api: ApiItemCosting): ItemCosting {
  return {
    id: String(api.id),
    itemId: String(api.item_id),
    itemName: api.item_name ?? undefined,
    itemCode: api.item_code ?? undefined,
    batch: Number(api.batch),
    castingPrice: Number(api.casting_price),
    totalCost: Number(api.total_cost),
    difference: Number(api.difference),
    updatedAt: api.updated_at ?? undefined,
    rows: [...(api.items ?? [])]
      .sort((a, b) => a.sequence_no - b.sequence_no)
      .map(row => ({
        id: String(row.id),
        materialName: row.material_name,
        rate: Number(row.rate),
        batch: Number(row.batch),
        useMaterial: Number(row.use_material),
        costing: Number(row.costing),
      })),
  }
}

export function useLabourCosts(params: LabourCostListParams) {
  const query = useQuery({
    queryKey: ['labour-costs', params],
    queryFn: () => listLabourCosts(params),
    placeholderData: keepPreviousData,
  })
  return {
    data: (query.data?.data ?? []).map(toLabourCost),
    meta: query.data?.meta,
    isLoading: query.isLoading,
  }
}

export function useSaveLabourCost() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id?: string; payload: LabourCostPayload }) =>
      id ? updateLabourCost(Number(id), payload) : createLabourCost(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['labour-costs'] }),
  })
}

export function useDeleteLabourCost() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteLabourCost(Number(id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['labour-costs'] }),
  })
}

export function useItemCostings(params: ItemCostingListParams) {
  const query = useQuery({
    queryKey: ['item-costings', params],
    queryFn: () => listItemCostings(params),
    placeholderData: keepPreviousData,
  })
  return {
    data: (query.data?.data ?? []).map(toItemCosting),
    meta: query.data?.meta,
    isLoading: query.isLoading,
  }
}

/** ERP-BE's update only upserts rows, so rows removed in the form are deleted afterwards. */
export function useSaveItemCosting() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      payload,
      removedRowIds = [],
    }: {
      id?: string
      payload: ItemCostingPayload
      removedRowIds?: string[]
    }) => {
      if (!id) return createItemCosting(payload)
      const saved = await updateItemCosting(Number(id), payload)
      // Sequential: each delete recomputes the costing's totals on ERP-BE.
      for (const rowId of removedRowIds) await deleteItemCostingRow(Number(id), Number(rowId))
      return saved
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['item-costings'] }),
  })
}

export function useDeleteItemCosting() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteItemCosting(Number(id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['item-costings'] }),
  })
}
