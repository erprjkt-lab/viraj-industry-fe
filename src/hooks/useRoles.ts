import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createRole, deleteRole, listRoles, syncRolePermissions, updateRole } from '@/api/roles'
import { usePermissionStore } from '@/store/permissionStore'
import type {
  CreateRolePayload,
  SyncRolePermissionsPayload,
  UpdateRolePayload,
} from '@/types/api/rbac'
import type { LookupOptions } from '@/hooks/usePagedLookup'

export function useRoles(page = 1, perPage = 100, { search, enabled = true }: LookupOptions = {}) {
  const query = useQuery({
    queryKey: ['roles', page, perPage, search ?? ''],
    queryFn: () => listRoles(page, perPage, search),
    enabled,
  })
  return { ...query, data: query.data?.data, meta: query.data?.meta }
}

export function useCreateRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateRolePayload) => createRole(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['roles'] }),
  })
}

export function useUpdateRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateRolePayload }) =>
      updateRole(id, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['roles'] }),
  })
}

export function useSyncRolePermissions() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: SyncRolePermissionsPayload }) =>
      syncRolePermissions(id, payload),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] })
      queryClient.invalidateQueries({ queryKey: ['menus', 'sidebar'] })
      await usePermissionStore.getState().refreshPermissions()
    },
  })
}

export function useDeleteRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deleteRole(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['roles'] }),
  })
}
