import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { dieBlocksApi, fixturesApi } from '@/api/tooling'
import type { ApiToolingRecord, ToolingPayload } from '@/types/api/masters'
import type { DieBlock } from '@/types/masters'

/** What the Fixture / Die-Block form edits. */
export interface ToolingInput {
  code: string
  name: string
  type?: string
  description?: string
  status: 'active' | 'inactive'
}

function toTooling(api: ApiToolingRecord): DieBlock {
  return {
    id: String(api.id),
    code: api.code,
    name: api.name,
    type: api.type ?? undefined,
    description: api.description ?? undefined,
    status: api.status === 0 ? 'inactive' : 'active',
    createdAt: api.created_at ?? '',
    updatedAt: api.updated_at ?? '',
  }
}

function toPayload(input: Partial<ToolingInput>): ToolingPayload {
  return {
    code: input.code,
    name: input.name,
    type: input.type,
    description: input.description,
    status: input.status === 'inactive' ? 0 : 1,
  }
}

/** List + create / update / delete hooks for one tooling master. Fixtures and
 *  Dies/Blocks share the shape; only the endpoint and cache key differ. */
function makeToolingHooks(api: typeof fixturesApi, key: string) {
  return {
    useList(page = 1, perPage = 20, search?: string) {
      const query = useQuery({
        queryKey: [key, page, perPage, search ?? ''],
        queryFn: () => api.list(page, perPage, search),
        placeholderData: keepPreviousData,
      })
      return {
        data: (query.data?.data ?? []).map(toTooling),
        meta: query.data?.meta,
        isLoading: query.isLoading,
      }
    },
    useCreate() {
      const queryClient = useQueryClient()
      return useMutation({
        mutationFn: (input: ToolingInput) => api.create(toPayload(input)),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: [key] }),
      })
    },
    useUpdate() {
      const queryClient = useQueryClient()
      return useMutation({
        mutationFn: ({ id, payload }: { id: string; payload: Partial<ToolingInput> }) =>
          api.update(Number(id), toPayload(payload)),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: [key] }),
      })
    },
    useDelete() {
      const queryClient = useQueryClient()
      return useMutation({
        mutationFn: (id: string) => api.remove(Number(id)),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: [key] }),
      })
    },
  }
}

export const fixtureHooks = makeToolingHooks(fixturesApi, 'fixtures')
export const dieBlockHooks = makeToolingHooks(dieBlocksApi, 'dieBlocks')
