import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createItemCategory,
  deleteItemCategory,
  listItemCategories,
  updateItemCategory,
} from '@/api/itemCategories'
import type {
  ApiItemCategory,
  CreateItemCategoryPayload,
  UpdateItemCategoryPayload,
} from '@/types/api/masters'
import type { ItemCategory } from '@/types/masters'
import type { LookupOptions } from '@/hooks/usePagedLookup'

/** No-arg calls keep the old single-fetch behaviour for dropdowns. */
export function useItemCategories(
  page = 1,
  perPage = 200,
  { search, enabled = true }: LookupOptions = {},
) {
  const { data, isLoading } = useQuery({
    queryKey: ['masters', 'itemCategories', page, perPage, search ?? ''],
    queryFn: () => listItemCategories(page, perPage, search),
    placeholderData: keepPreviousData,
    enabled,
  })
  return { data: data?.data ?? [], meta: data?.meta, isLoading }
}

function toItemCategory(api: ApiItemCategory, byId: Map<number, ApiItemCategory>): ItemCategory {
  return {
    id: String(api.id),
    name: api.name,
    code: api.code ?? undefined,
    parentId: api.parent_id ? String(api.parent_id) : null,
    parentName: api.parent_id ? (api.parent_name ?? byId.get(api.parent_id)?.name) : undefined,
    isFinal: api.is_final,
    status: api.status === 0 ? 'inactive' : 'active',
    createdAt: api.created_at ?? '',
    updatedAt: api.created_at ?? '',
  }
}

// Mapped-to-FE-shape list for the Item Category master screen, distinct from
// the raw `useItemCategories()` above which dropdown consumers (Raw Material/
// Finished Good forms etc.) already depend on for its ApiItemCategory shape.
/** One page of the master, searched (name, code) on ERP-BE, which sends each
 *  row's parent_name. The wide lookup page is fetched only to fill it in from a
 *  server too old to send it. */
export function useItemCategoryList(page = 1, perPage = 20, search?: string) {
  const { data: categories, meta, isLoading } = useItemCategories(page, perPage, { search })
  const { data: lookup } = useItemCategories(1, 200, {
    enabled: categories.some(c => c.parent_id && c.parent_name === undefined),
  })
  const byId = new Map([...lookup, ...categories].map(c => [c.id, c]))
  return { data: categories.map(c => toItemCategory(c, byId)), meta, isLoading }
}

export function useCreateItemCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateItemCategoryPayload) => createItemCategory(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['masters', 'itemCategories'] }),
  })
}

export function useUpdateItemCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateItemCategoryPayload }) =>
      updateItemCategory(Number(id), payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['masters', 'itemCategories'] }),
  })
}

export function useDeleteItemCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteItemCategory(Number(id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['masters', 'itemCategories'] }),
  })
}
