import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createLocation,
  deactivateLocation,
  deleteLocation,
  listLocations,
  updateLocation,
} from '@/api/locations'
import type { ApiLocation, CreateLocationPayload, UpdateLocationPayload } from '@/types/api/masters'
import type { StoreLocation } from '@/types/masters'
import type { LookupOptions } from '@/hooks/usePagedLookup'

export interface LocationOption {
  id: string
  code: string
  name: string
  isActive: boolean
}

function toLocation(api: ApiLocation): LocationOption {
  return { id: String(api.id), code: api.code, name: api.name, isActive: api.is_active }
}

function toStoreLocation(api: ApiLocation): StoreLocation {
  return {
    id: String(api.id),
    code: api.code,
    name: api.name,
    parentLocationId: api.parent_location_id ? String(api.parent_location_id) : null,
    parentName: api.parent_name ?? undefined,
    locationType: api.location_type,
    isActive: api.is_active,
    isSystem: api.location_type > 0,
    createdAt: api.created_at ?? '',
  }
}

export function useLocations(
  page = 1,
  perPage = 100,
  { search, enabled = true, activeOnly = false }: LookupOptions & { activeOnly?: boolean } = {},
) {
  const query = useQuery({
    queryKey: ['locations', page, perPage, search ?? '', activeOnly],
    queryFn: () => listLocations(page, perPage, search, activeOnly),
    enabled,
  })
  return {
    data: (query.data?.data ?? []).map(toLocation),
    meta: query.data?.meta,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
  }
}

/** Active locations only, filtered on ERP-BE — for pickers where a deactivated
 *  location must not be chosen. */
export function useActiveLocations(page = 1, perPage = 100, options: LookupOptions = {}) {
  return useLocations(page, perPage, { ...options, activeOnly: true })
}

/** The same rows as useLocations(), shaped for the Store Location master screen. */
/** One page of the Store Locations master, searched (code, name) on ERP-BE. */
export function useStoreLocations(page = 1, perPage = 20, search?: string) {
  const query = useQuery({
    queryKey: ['locations', 'page', page, perPage, search ?? ''],
    queryFn: () => listLocations(page, perPage, search),
    placeholderData: keepPreviousData,
  })
  return {
    data: (query.data?.data ?? []).map(toStoreLocation),
    meta: query.data?.meta,
    isLoading: query.isLoading,
  }
}

function useLocationInvalidation() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['locations'] })
}

export function useCreateLocation() {
  const invalidate = useLocationInvalidation()
  return useMutation({
    mutationFn: (payload: CreateLocationPayload) => createLocation(payload),
    onSuccess: invalidate,
  })
}

export function useUpdateLocation() {
  const invalidate = useLocationInvalidation()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateLocationPayload }) =>
      updateLocation(Number(id), payload),
    onSuccess: invalidate,
  })
}

export function useDeactivateLocation() {
  const invalidate = useLocationInvalidation()
  return useMutation({
    mutationFn: (id: string) => deactivateLocation(Number(id)),
    onSuccess: invalidate,
  })
}

export function useDeleteLocation() {
  const invalidate = useLocationInvalidation()
  return useMutation({
    mutationFn: (id: string) => deleteLocation(Number(id)),
    onSuccess: invalidate,
  })
}
