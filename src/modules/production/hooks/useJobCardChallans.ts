import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { DateRangeParams } from '@/api/dateRange'
import {
  closeChallan,
  createChallan,
  deleteChallan,
  listChallans,
  listChallansForJobCard,
  unmarkChallanReceived,
  getChallanCounts,
} from '@/api/jobCardChallans'
import type {
  ApiJobCardChallan,
  ApiJobCardChallanItem,
  CreateChallanPayload,
} from '@/types/api/production'
import type { Challan, ChallanItem, ChallanStatus } from '@/types/production'

export const CHALLAN_STATUS_CODE = { open: 0, received: 1, closed: 2 } as const

const STATUS_BY_CODE: Record<number, ChallanStatus> = {
  0: 'open',
  1: 'received',
  2: 'closed',
}

function toChallanItem(api: ApiJobCardChallanItem): ChallanItem {
  return {
    id: String(api.id),
    challanId: String(api.challan_id),
    challanRequestId: String(api.challan_request_id),
    jobCardId: String(api.job_card_id),
    jobCardNumber: api.job_card_number ?? undefined,
    itemName: api.item_name ?? undefined,
    isRework: api.is_rework ?? false,
    processId: String(api.process_id),
    processName: api.process_name ?? '',
    dispatchedQty: Number(api.dispatched_qty),
    receivedQty: Number(api.received_qty),
    rejectedQty: Number(api.rejected_qty ?? 0),
    outstandingQty: Number(api.outstanding_qty),
    rate: api.rate != null ? Number(api.rate) : undefined,
    amount: api.amount != null ? Number(api.amount) : undefined,
  }
}

function toChallan(api: ApiJobCardChallan): Challan {
  return {
    id: String(api.id),
    challanNumber: api.challan_number,
    challanDate: api.challan_date ?? '',
    destinationPartyId: String(api.destination_party_id),
    destinationPartyName: api.destination_party_name ?? '',
    status: STATUS_BY_CODE[api.status] ?? 'open',
    items: (api.items ?? []).map(toChallanItem),
  }
}

export function useChallansForJobCard(jobCardId: string | undefined) {
  const query = useQuery({
    queryKey: ['production', 'challans', 'byJobCard', jobCardId],
    queryFn: async () => (await listChallansForJobCard(Number(jobCardId))).data.map(toChallan),
    enabled: !!jobCardId,
  })
  return { ...query, data: query.data ?? [], isLoading: query.isLoading }
}

/** The newest `limit` challans, optionally of one status, filtered on ERP-BE.
 *  The Outsource list widens `limit` with "Load older challans" rather than
 *  cutting off silently. ERP-BE returns each challan once, however many job
 *  cards its items span. */
/** One page of challans, filtered, searched and paged on ERP-BE. */
export function useChallanList(
  status: number | undefined,
  page: number,
  perPage: number,
  dates: DateRangeParams = {},
  /** Challan no., vendor, job card no. or process — matched on ERP-BE. */
  search?: string,
  enabled = true,
) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: [
      'production',
      'challans',
      'list',
      status ?? 'all',
      page,
      perPage,
      dates,
      search ?? '',
    ],
    queryFn: () => listChallans({ page, perPage, status, search, ...dates }),
    placeholderData: keepPreviousData,
    enabled,
    // Shared screen: pick up other users' changes every minute while the tab is
    // visible (react-query pauses the interval for hidden tabs).
    refetchInterval: 60_000,
  })

  const refetch = async () => {
    await queryClient.invalidateQueries({ queryKey: ['production', 'challans'] })
  }

  return {
    data: (query.data?.data ?? []).map(toChallan),
    total: query.data?.meta.total ?? 0,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    refetch,
  }
}

/** Challan totals per status for the summary tiles, counted on ERP-BE across
 *  every challan in the date window (not just the rows loaded on screen). */
export function useChallanCounts(dates: DateRangeParams = {}) {
  const query = useQuery({
    queryKey: ['production', 'challans', 'counts', dates],
    queryFn: async () => (await getChallanCounts(dates)).data,
    refetchInterval: 60_000,
  })
  const counts = query.data
  return {
    total: counts?.all ?? 0,
    open: counts?.open ?? 0,
    received: counts?.received ?? 0,
    closed: counts?.closed ?? 0,
  }
}

export function useCreateChallan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateChallanPayload) => createChallan(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['production', 'challans'] })
      queryClient.invalidateQueries({ queryKey: ['production', 'challanRequests'] })
    },
  })
}

export function useUnmarkChallanReceived() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (challanId: string) => unmarkChallanReceived(Number(challanId)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['production', 'challans'] }),
  })
}

export function useCloseChallan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (challanId: string) => closeChallan(Number(challanId)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['production', 'challans'] }),
  })
}

// Deleting an open challan hands its dispatched qty back to the requests it was
// built from, so the pending-request list has to be refetched too.
export function useDeleteChallan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (challanId: string) => deleteChallan(Number(challanId)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['production', 'challans'] })
      queryClient.invalidateQueries({ queryKey: ['production', 'challanRequests'] })
    },
  })
}
