import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createDesignation,
  deleteDesignation,
  listDesignations,
  updateDesignation,
} from '@/api/designations'
import type { CreateDesignationPayload, UpdateDesignationPayload } from '@/types/api/hr'
import type { Designation } from '@/types/hr'
import type { LookupOptions } from '@/hooks/usePagedLookup'

export function useDesignations(
  page = 1,
  perPage = 100,
  { search, enabled = true }: LookupOptions = {},
) {
  // ERP-BE stores each designation's department and sends its name, so no
  // department list rides along any more.
  const query = useQuery({
    queryKey: ['designations', page, perPage, search ?? ''],
    queryFn: () => listDesignations(page, perPage, search),
    placeholderData: keepPreviousData,
    enabled,
  })

  const data: Designation[] | undefined = query.data?.data.map(api => ({
    id: String(api.id),
    title: api.name,
    level: 0,
    departmentId: api.department_id ? String(api.department_id) : null,
    departmentName: api.department_name ?? undefined,
    createdAt: api.created_at ?? '',
    updatedAt: api.created_at ?? '',
  }))

  return { ...query, data, meta: query.data?.meta, isLoading: query.isLoading }
}

const withDepartment = <T extends object>(payload: T, departmentId: string | null) => ({
  ...payload,
  department_id: departmentId ? Number(departmentId) : null,
})

export function useCreateDesignation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      payload,
      departmentId,
    }: {
      payload: CreateDesignationPayload
      departmentId: string | null
    }) => createDesignation(withDepartment(payload, departmentId)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['designations'] }),
  })
}

export function useUpdateDesignation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      payload,
      departmentId,
    }: {
      id: number
      payload: UpdateDesignationPayload
      departmentId: string | null
    }) => updateDesignation(id, withDepartment(payload, departmentId)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['designations'] }),
  })
}

export function useDeleteDesignation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deleteDesignation(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['designations'] }),
  })
}
