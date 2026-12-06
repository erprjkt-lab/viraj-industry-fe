import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createChallanRequest,
  deleteChallanRequest,
  listChallanRequestsForJobCard,
  listPendingChallanRequests,
} from '@/api/jobCardChallanRequests'
import type { ApiJobCardChallanRequest, CreateChallanRequestPayload } from '@/types/api/production'
import type { ChallanRequest } from '@/types/production'

function toChallanRequest(api: ApiJobCardChallanRequest): ChallanRequest {
  return {
    id: String(api.id),
    jobCardId: String(api.job_card_id),
    jobCardNumber: api.job_card_number ?? undefined,
    itemName: api.item_name ?? undefined,
    processId: String(api.process_id),
    processName: api.process_name ?? '',
    requestedQty: Number(api.requested_qty),
    dispatchedQty: Number(api.dispatched_qty),
    consumedQty: Number(api.consumed_qty),
    pendingQty: Number(api.pending_qty),
    isRework: api.is_rework ?? false,
    status: api.status === 1 ? 'fulfilled' : 'pending',
    requestedByName: api.requested_by_name ?? undefined,
    requestedAt: api.requested_at ?? undefined,
  }
}

export function useChallanRequestsForJobCard(jobCardId: string | undefined) {
  const query = useQuery({
    queryKey: ['production', 'challanRequests', 'byJobCard', jobCardId],
    queryFn: async () =>
      (await listChallanRequestsForJobCard(Number(jobCardId))).data.map(toChallanRequest),
    enabled: !!jobCardId,
  })
  return { ...query, data: query.data ?? [], isLoading: query.isLoading }
}

/** One page of pending requests, searched and paged on ERP-BE. */
export function usePendingChallanRequests(
  params: { page?: number; perPage?: number; search?: string } = {},
  enabled = true,
) {
  const query = useQuery({
    queryKey: ['production', 'challanRequests', 'pending', params],
    queryFn: () => listPendingChallanRequests(params),
    placeholderData: keepPreviousData,
    enabled,
    // Shared screen: pick up other users' changes every minute while the tab is
    // visible (react-query pauses the interval for hidden tabs).
    refetchInterval: 60_000,
  })
  return {
    data: (query.data?.data ?? []).map(toChallanRequest),
    total: query.data?.meta?.total ?? 0,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
  }
}

export function useCreateChallanRequest(jobCardId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateChallanRequestPayload) =>
      createChallanRequest(Number(jobCardId), payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['production', 'challanRequests', 'byJobCard', jobCardId],
      })
      queryClient.invalidateQueries({ queryKey: ['production', 'challanRequests', 'pending'] })
    },
  })
}

export function useDeleteChallanRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (requestId: string) => deleteChallanRequest(Number(requestId)),
    // Invalidates both the per-job-card and the pending lists; the caller may be
    // on either one.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['production', 'challanRequests'] }),
  })
}
