import { apiRequest } from '@/api/client'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type { ApiToolingRecord, ToolingPayload } from '@/types/api/masters'

// Fixtures and Dies/Blocks are two production-tooling masters with the same
// endpoints on ERP-BE (`/fixtures`, `/dies-blocks`); only the path differs.
function makeToolingEndpoints(path: string) {
  return {
    list: (page = 1, perPage = 20, search?: string): Promise<PaginatedEnvelope<ApiToolingRecord>> =>
      apiRequest(`/api/v1/${path}`, {
        query: { page, per_page: perPage, ...(search ? { search } : {}) },
      }),
    create: (payload: ToolingPayload): Promise<ApiEnvelope<ApiToolingRecord>> =>
      apiRequest(`/api/v1/${path}`, { method: 'POST', body: payload }),
    update: (id: number, payload: ToolingPayload): Promise<ApiEnvelope<ApiToolingRecord>> =>
      apiRequest(`/api/v1/${path}/${id}`, { method: 'PUT', body: payload }),
    remove: (id: number): Promise<void> =>
      apiRequest(`/api/v1/${path}/${id}`, { method: 'DELETE' }),
  }
}

export const fixturesApi = makeToolingEndpoints('fixtures')
export const dieBlocksApi = makeToolingEndpoints('dies-blocks')
