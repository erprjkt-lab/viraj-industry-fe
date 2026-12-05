import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { rawMaterialsApi } from '@/api/items'
import type { ApiItemCategory, ApiItemMaster, ApiMaterialGrade, ApiUom } from '@/types/api/masters'
import type { RawMaterial } from '@/types/masters'
import type { RawMaterialInput } from '../store/mastersStore'
import { useItemCategories } from './useItemCategories'
import { useMaterialGrades } from './useMaterialGrades'
import { useUoms } from './useUoms'

function idOrNull(id: number | null): string | null {
  return id ? String(id) : null
}

function toRawMaterial(
  api: ApiItemMaster,
  categoriesById: Map<string, ApiItemCategory>,
  uomsById: Map<string, ApiUom>,
  materialGradesById: Map<string, ApiMaterialGrade>,
): RawMaterial {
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
    materialGradeId,
    materialGrade:
      api.material_grade_name ??
      (materialGradeId ? materialGradesById.get(materialGradeId)?.material_grade : undefined),
    materialType: api.material_type ?? undefined,
    shape: api.shape ?? undefined,
    diameter: api.diameter ?? undefined,
    width: api.width ?? undefined,
    thickness: api.thickness ?? undefined,
    length: api.length ?? undefined,
    density: api.density ?? undefined,
    color: api.color ?? undefined,
    price: api.price ?? undefined,
    batchTracking: api.batch_tracking,
    heatTracking: api.heat_tracking,
    serialTracking: api.serial_tracking,
    createdAt: api.created_at ?? '',
    updatedAt: api.updated_at ?? '',
  }
}

function toPayload(input: Partial<RawMaterialInput>) {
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
    material_grade: input.materialGradeId ? Number(input.materialGradeId) : null,
    material_type: input.materialType,
    shape: input.shape,
    diameter: input.diameter,
    width: input.width,
    thickness: input.thickness,
    length: input.length,
    density: input.density,
    color: input.color,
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
export function useRawMaterials(
  page = 1,
  perPage = 100,
  withNames = true,
  enabled = true,
  search?: string,
) {
  const query = useQuery({
    queryKey: ['rawMaterials', page, perPage, search ?? ''],
    queryFn: () => rawMaterialsApi.list(page, perPage, search),
    placeholderData: keepPreviousData,
    enabled,
  })
  // ERP-BE sends category/uom/grade names with each item; the three masters are
  // fetched only to fill them in from a server too old to send them.
  const { categoriesById, uomsById, materialGradesById } = useLookupMaps(
    withNames && !!query.data?.data.some(api => api.uom_name === undefined),
  )

  const data = query.data?.data.map(api =>
    toRawMaterial(api, categoriesById, uomsById, materialGradesById),
  )

  return { ...query, data, meta: query.data?.meta, isLoading: query.isLoading }
}

export function useRawMaterial(id: string | undefined) {
  const query = useQuery({
    queryKey: ['rawMaterials', id],
    queryFn: () => rawMaterialsApi.get(Number(id)),
    enabled: !!id,
  })
  const { categoriesById, uomsById, materialGradesById } = useLookupMaps(
    !!query.data && query.data.data.uom_name === undefined,
  )

  const data =
    query.data && id
      ? toRawMaterial(query.data.data, categoriesById, uomsById, materialGradesById)
      : undefined

  return { ...query, data, isLoading: query.isLoading }
}

export function useCreateRawMaterial() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: RawMaterialInput) => {
      return await rawMaterialsApi.create(toPayload(input))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rawMaterials'] })
      queryClient.invalidateQueries({ queryKey: ['procurementItems'] })
    },
  })
}

export function useUpdateRawMaterial() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Partial<RawMaterialInput> }) => {
      return await rawMaterialsApi.update(Number(id), toPayload(payload))
    },
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['rawMaterials'] })
      queryClient.invalidateQueries({ queryKey: ['rawMaterials', variables.id] })
      queryClient.invalidateQueries({ queryKey: ['procurementItems'] })
    },
  })
}

export function useDeleteRawMaterial() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => rawMaterialsApi.remove(Number(id)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rawMaterials'] })
      queryClient.invalidateQueries({ queryKey: ['procurementItems'] })
    },
  })
}
