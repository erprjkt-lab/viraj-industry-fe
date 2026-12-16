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
  CostingFormulaType,
  ApiLabourCost,
  ItemCostingPayload,
  LabourCostPayload,
} from '@/types/api/production'
import type { ItemCosting, LabourCost } from '@/types/production'

export interface CostingFormula {
  /** Short name in the Formula dropdown. */
  label: string
  /** The calculation, in the words the costing sheet uses. */
  formula: string
  /** When to pick it. */
  hint: string
  /** False when Batch and Use Material play no part (and are disabled). */
  usesBatch: boolean
  /** What to type in Rate 2; absent when the formula has no Rate 2. */
  rate2?: string
}

/** ERP-BE ItemCostingService::calculateRowCosting, one entry per formula_type. */
export const FORMULAS: Record<CostingFormulaType, CostingFormula> = {
  standard: {
    label: 'Standard',
    formula: 'Rate × Use Material ÷ Batch',
    hint: 'Carbon, Silicon, Manganese, Slag, Bentonite…',
    usesBatch: true,
  },
  manual: {
    label: 'Fixed amount',
    formula: 'Rate as entered (₹/kg)',
    hint: 'Scrap, Light, Labour, Clean Cost, Transport…',
    usesBatch: false,
  },
  scrap_burn: {
    label: 'Scrap Burn',
    formula: '(Rate × Use Material ÷ Batch) − Rate 2',
    hint: 'Scrap Burn row',
    usesBatch: true,
    rate2: 'Scrap rate',
  },
  runner: {
    label: 'Runner',
    formula: 'Rate × Rate 2 ÷ 12.6',
    hint: 'Runner row',
    usesBatch: false,
    rate2: 'Light costing',
  },
  casting_price: {
    label: 'Casting Price',
    formula: '(Rate × Use Material ÷ Batch) × Rate 2 ÷ 8.96',
    hint: 'Casting Price row',
    usesBatch: true,
    rate2: 'Rate 2 from sheet',
  },
}

export interface CostingInput {
  formulaType?: CostingFormulaType
  rate?: number
  rate2?: number
  useMaterial?: number
  batch?: number
}

/** ERP-BE's row formulas, mirrored for the live preview while typing. */
export function rowCosting({
  formulaType = 'standard',
  rate = 0,
  rate2 = 0,
  useMaterial = 0,
  batch = 0,
}: CostingInput): number {
  const perBatch = batch ? (rate * useMaterial) / batch : 0
  switch (formulaType) {
    case 'manual':
      return rate
    case 'scrap_burn':
      return perBatch - rate2
    case 'runner':
      return (rate * rate2) / 12.6
    case 'casting_price':
      return (perBatch * rate2) / 8.96
    default:
      return perBatch
  }
}

/**
 * Before formula_type existed, a flat ₹/kg row was saved as rate = amount with
 * use = batch = 1 (and now migrates as 'standard'). It costs the same either
 * way, so it is shown — and re-saved — as a fixed amount.
 */
export function formulaOf(row: {
  formula_type?: CostingFormulaType
  batch: number
  useMaterial: number
}): CostingFormulaType {
  const type = row.formula_type ?? 'standard'
  return type === 'standard' && row.batch === 1 && row.useMaterial === 1 ? 'manual' : type
}

export interface CostingTemplateRow {
  materialName: string
  rate: number
  formulaType: CostingFormulaType
  /** Only where the sheet uses its own batch instead of the costing's. */
  batch?: number
  useMaterial?: number
}

/** The rows of the "costing of pattern of pcs" sheet, so a new costing starts from the familiar list. */
export const COSTING_TEMPLATE: CostingTemplateRow[] = [
  { materialName: 'Scrap / Iron Chips', rate: 38.5, formulaType: 'manual' },
  { materialName: 'Scrap Burn', rate: 0, formulaType: 'scrap_burn' },
  { materialName: 'Light', rate: 7.1, formulaType: 'manual' },
  { materialName: 'Carbon', rate: 28, formulaType: 'standard', useMaterial: 0 },
  { materialName: 'Silicon', rate: 105, formulaType: 'standard', useMaterial: 0 },
  { materialName: 'Manganese', rate: 86, formulaType: 'standard', useMaterial: 0.8 },
  { materialName: 'Anoclean', rate: 165, formulaType: 'standard', useMaterial: 0.3 },
  { materialName: 'Slag', rate: 17, formulaType: 'standard', useMaterial: 2 },
  { materialName: 'Labour', rate: 7, formulaType: 'manual' },
  { materialName: 'Bentonite', rate: 5.75, formulaType: 'standard', batch: 300, useMaterial: 2.5 },
  { materialName: 'Luster', rate: 24, formulaType: 'standard', batch: 300, useMaterial: 1.2 },
  { materialName: 'Runner', rate: 0, formulaType: 'runner' },
  { materialName: 'Clean Cost', rate: 1.15, formulaType: 'manual' },
  { materialName: 'Transport', rate: 0, formulaType: 'manual' },
  { materialName: 'Office Charge', rate: 0.5, formulaType: 'manual' },
  { materialName: 'Cold Core', rate: 0, formulaType: 'manual' },
  { materialName: 'Amine Gas', rate: 0, formulaType: 'manual' },
  { materialName: 'Grinder', rate: 2, formulaType: 'manual' },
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
      .map(row => {
        const batch = Number(row.batch)
        const useMaterial = Number(row.use_material)
        return {
          id: String(row.id),
          materialName: row.material_name,
          formulaType: formulaOf({ formula_type: row.formula_type, batch, useMaterial }),
          rate: Number(row.rate),
          rate2: Number(row.rate2 ?? 0),
          batch,
          useMaterial,
          costing: Number(row.costing),
        }
      }),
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
