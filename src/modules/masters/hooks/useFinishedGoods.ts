import type { LookupOptions } from '@/hooks/usePagedLookup'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { finishedGoodsApi } from '@/api/items'
import type { ApiItemCategory, ApiItemMaster, ApiMaterialGrade, ApiUom } from '@/types/api/masters'
import type { FinishedGood } from '@/types/masters'
import type { FinishedGoodInput } from '../store/mastersStore'
import { useItemCategories } from './useItemCategories'
import { useMaterialGrades } from './useMaterialGrades'
import { useUoms } from './useUoms'

// item_master forces category_id/uom_id/material_grade to 0 (never NULL) when
// unset — treat 0 the same as null when resolving back to the frontend shape.
function idOrNull(id: number | null): string | null {
  return id ? String(id) : null
}

function toFinishedGood(
  api: ApiItemMaster,
  categoriesById: Map<string, ApiItemCategory>,
  uomsById: Map<string, ApiUom>,
  materialGradesById: Map<string, ApiMaterialGrade>,
): FinishedGood {
  const categoryId = idOrNull(api.category_id)
  const uomId = idOrNull(api.uom_id)
  const alternateUomId = idOrNull(api.alternate_uom_id)
  const materialGradeId = idOrNull(api.material_grade)
  return {
    id: String(api.id),
    code: api.item_code,
    name: api.item_name,
    categoryId,
    category: api.category_name ?? (categoryId ? (categoriesById.get(categoryId)?.name ?? '') : ''),
    brand: api.brand ?? undefined,
    uomId,
    uom: api.uom_name ?? (uomId ? (uomsById.get(uomId)?.name ?? '') : ''),
    alternateUomId,
    alternateUom:
      api.alternate_uom_name ?? (alternateUomId ? uomsById.get(alternateUomId)?.name : undefined),
    hsnCode: api.hsn_code ?? undefined,
    gstPercent: api.gst_percent ?? undefined,
    description: api.description ?? undefined,
    status: api.status === 0 ? 'inactive' : 'active',
    imageUrl: api.image ?? undefined,
    customerId: api.party_id ? String(api.party_id) : null,
    customerName: api.party_name ?? undefined,
    customerPartNo: api.customer_part_no ?? undefined,
    drawingNo: api.drawing_no ?? undefined,
    drawingRevision: api.drawing_revision ?? undefined,
    drawingFileName: api.drawing_file ?? undefined,
    materialGradeId,
    materialGrade:
      api.material_grade_name ??
      (materialGradeId ? materialGradesById.get(materialGradeId)?.material_grade : undefined),
    weight: api.weight ?? undefined,
    cavity: api.cavity ?? undefined,
    price: api.price ?? undefined,
    batchTracking: api.batch_tracking,
    heatTracking: api.heat_tracking,
    serialTracking: api.serial_tracking,
    createdAt: api.created_at ?? '',
    updatedAt: api.updated_at ?? '',
  }
}

function toPayload(input: Partial<FinishedGoodInput>) {
  return {
    item_name: input.name,
    category_id: input.categoryId ? Number(input.categoryId) : null,
    brand: input.brand,
    uom_id: input.uomId ? Number(input.uomId) : null,
    alternate_uom_id: input.alternateUomId ? Number(input.alternateUomId) : null,
    hsn_code: input.hsnCode,
    gst_percent: input.gstPercent,
    description: input.description,
    status: input.status === 'inactive' ? 0 : 1,
    batch_tracking: input.batchTracking,
    heat_tracking: input.heatTracking,
    serial_tracking: input.serialTracking,
    party_id: input.customerId ? Number(input.customerId) : null,
    customer_part_no: input.customerPartNo,
    drawing_no: input.drawingNo,
    drawing_revision: input.drawingRevision,
    drawing_file: input.drawingFileName,
    material_grade: input.materialGradeId ? Number(input.materialGradeId) : null,
    weight: input.weight,
    // null, not undefined: emptying the field has to clear it.
    cavity: input.cavity ?? null,
    price: input.price,
  }
}

function useLookupMaps(enabled: boolean) {
  const { data: categories } = useItemCategories(1, 200, { enabled })
  const { data: uoms } = useUoms(1, 200, { enabled })
  const { data: materialGrades } = useMaterialGrades(1, 200, { enabled })
  return {
    categoriesById: new Map(categories.map(c => [String(c.id), c])),
    uomsById: new Map(uoms.map(u => [String(u.id), u])),
    materialGradesById: new Map(materialGrades.map(m => [String(m.id), m])),
  }
}

/** `withNames` false never fetches the category/uom/grade masters, even from a
 *  server too old to send those names inline — for a picker that shows only
 *  code and name. */
export function useFinishedGoods(
  page = 1,
  perPage = 100,
  withNames = true,
  enabled = true,
  search?: string,
) {
  const query = useQuery({
    queryKey: ['finishedGoods', page, perPage, search ?? ''],
    queryFn: () => finishedGoodsApi.list(page, perPage, search),
    placeholderData: keepPreviousData,
    enabled,
  })
  // ERP-BE sends category/uom/grade names with each item; the three masters are
  // fetched only to fill them in from a server too old to send them.
  const { categoriesById, uomsById, materialGradesById } = useLookupMaps(
    withNames && !!query.data?.data.some(api => api.uom_name === undefined),
  )

  const data = query.data?.data.map(api =>
    toFinishedGood(api, categoriesById, uomsById, materialGradesById),
  )

  return { ...query, data, meta: query.data?.meta, isLoading: query.isLoading }
}

export function useFinishedGood(id: string | undefined) {
  const query = useQuery({
    queryKey: ['finishedGoods', id],
    queryFn: () => finishedGoodsApi.get(Number(id)),
    enabled: !!id,
  })
  const { categoriesById, uomsById, materialGradesById } = useLookupMaps(
    !!query.data && query.data.data.uom_name === undefined,
  )

  const data =
    query.data && id
      ? toFinishedGood(query.data.data, categoriesById, uomsById, materialGradesById)
      : undefined

  return { ...query, data, isLoading: query.isLoading }
}

export function useCreateFinishedGood() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: FinishedGoodInput) => {
      return await finishedGoodsApi.create(toPayload(input))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finishedGoods'] })
      queryClient.invalidateQueries({ queryKey: ['procurementItems'] })
    },
  })
}

export function useUpdateFinishedGood() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Partial<FinishedGoodInput> }) => {
      return await finishedGoodsApi.update(Number(id), toPayload(payload))
    },
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['finishedGoods'] })
      queryClient.invalidateQueries({ queryKey: ['finishedGoods', variables.id] })
      // Job cards show the item's name and cavity.
      queryClient.invalidateQueries({ queryKey: ['production', 'jobCards'] })
      queryClient.invalidateQueries({ queryKey: ['procurementItems'] })
    },
  })
}

export function useDeleteFinishedGood() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => finishedGoodsApi.remove(Number(id)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finishedGoods'] })
      queryClient.invalidateQueries({ queryKey: ['procurementItems'] })
    },
  })
}

/** useFinishedGoods shaped for usePagedLookup's (page, perPage, options) — a code/name picker. */
export const useFinishedGoodLookup = (
  page: number,
  perPage: number,
  { search, enabled = true }: LookupOptions,
) => useFinishedGoods(page, perPage, false, enabled, search)
