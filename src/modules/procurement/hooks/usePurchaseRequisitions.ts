import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type { LookupOptions } from '@/hooks/usePagedLookup'
import type { DateRangeParams } from '@/api/dateRange'
import {
  approvePurchaseRequisition,
  createPurchaseRequisition,
  deletePurchaseRequisition,
  getPurchaseRequisition,
  getPurchaseRequisitionCounts,
  listPurchaseRequisitions,
  rejectPurchaseRequisition,
  updatePurchaseRequisition,
} from '@/api/purchaseRequisitions'
import type {
  ApiPurchaseRequisition,
  ApiPurchaseRequisitionItem,
  CreatePurchaseRequisitionPayload,
  UpdatePurchaseRequisitionPayload,
} from '@/types/api/procurement'
import type {
  PurchaseRequisition,
  PurchaseRequisitionItem,
  PurchaseRequisitionStatus,
  Priority,
} from '@/types/procurement'
import type { RequisitionDisplayStatus } from '../constants'

export interface PurchaseRequisitionItemInput {
  itemId: string
  itemCode?: string
  itemName?: string
  itemDescription?: string
  requiredQty: number
  uomId: string | null
  uomName?: string
  requiredDate?: string | null
  remarks?: string
}

export interface PurchaseRequisitionInput {
  requisitionDate: string
  departmentId?: string | null
  departmentName?: string
  priority: Priority
  remarks?: string
  items: PurchaseRequisitionItemInput[]
}

function toItem(api: ApiPurchaseRequisitionItem): PurchaseRequisitionItem {
  return {
    id: String(api.id),
    itemId: String(api.item_id),
    itemCode: api.item?.item_code,
    itemName: api.item?.item_name,
    itemDescription: api.item_description ?? undefined,
    requiredQty: Number(api.required_qty),
    uomId: api.uom_id ? String(api.uom_id) : null,
    uomName: api.uom?.name,
    requiredDate: api.required_date,
    pendingQty: Number(api.pending_qty),
    remarks: api.remarks ?? undefined,
  }
}

function toPurchaseRequisition(api: ApiPurchaseRequisition): PurchaseRequisition {
  return {
    id: String(api.id),
    requisitionNumber: api.requisition_number,
    requisitionDate: api.requisition_date,
    departmentId: api.department_id ? String(api.department_id) : null,
    departmentName: api.department?.name,
    priority: api.priority as Priority,
    status: api.status as PurchaseRequisitionStatus,
    displayStatus: api.display_status as PurchaseRequisition['displayStatus'],
    remarks: api.remarks ?? undefined,
    items: (api.items ?? []).map(toItem),
    createdBy: api.created_by != null ? String(api.created_by) : '—',
    approvedBy:
      api.approved_by_employee?.name ?? (api.approved_by != null ? String(api.approved_by) : null),
    approvedAt: api.approved_at,
    createdAt: api.created_at ?? '',
    updatedAt: api.updated_at ?? api.created_at ?? '',
  }
}

function toItemPayload(item: PurchaseRequisitionItemInput) {
  return {
    item_id: Number(item.itemId),
    item_description: item.itemDescription ?? null,
    required_qty: item.requiredQty,
    uom_id: item.uomId ? Number(item.uomId) : 0,
    required_date: item.requiredDate ?? null,
    remarks: item.remarks ?? null,
  }
}

function toCreatePayload(input: PurchaseRequisitionInput): CreatePurchaseRequisitionPayload {
  return {
    requisition_date: input.requisitionDate,
    department_id: input.departmentId ? Number(input.departmentId) : null,
    priority: input.priority,
    remarks: input.remarks ?? null,
    items: input.items.map(toItemPayload),
  }
}

function toUpdatePayload(
  input: Partial<PurchaseRequisitionInput>,
): UpdatePurchaseRequisitionPayload {
  return {
    requisition_date: input.requisitionDate,
    department_id:
      input.departmentId !== undefined
        ? input.departmentId
          ? Number(input.departmentId)
          : null
        : undefined,
    priority: input.priority,
    remarks: input.remarks,
    items: input.items?.map(toItemPayload),
  }
}

/** An enquiry has been raised once every item's pending qty is used up.
 * Only meaningful when items are loaded (detail endpoint, not the list). */
export function hasEnquiryCreated(pr: PurchaseRequisition): boolean {
  return pr.items.length > 0 && pr.items.every(item => item.pendingQty <= 0)
}

/** ERP-BE decides this; the item rule is only for a server too old to send it. */
export function requisitionDisplayStatus(pr: PurchaseRequisition): RequisitionDisplayStatus {
  if (pr.displayStatus) return pr.displayStatus
  return pr.status === 'APPROVED' && hasEnquiryCreated(pr) ? 'ENQUIRY_CREATED' : pr.status
}

const requisitionQuery = (id: string | undefined) => ({
  queryKey: ['purchase-requisitions', id],
  queryFn: async () => (await getPurchaseRequisition(Number(id))).data,
})

export function usePurchaseRequisitions(
  page = 1,
  perPage = 100,
  enabled = true,
  /** Requisition number, matched on ERP-BE. */
  search?: string,
  /** Filtered on ERP-BE (e.g. APPROVED). */
  status?: string,
  dates: DateRangeParams = {},
  /** ERP-BE display status (a status tab, incl. ENQUIRY_CREATED). */
  displayStatus?: string,
) {
  const query = useQuery({
    queryKey: [
      'purchase-requisitions',
      page,
      perPage,
      search ?? '',
      status ?? '',
      dates,
      displayStatus ?? '',
    ],
    queryFn: () => listPurchaseRequisitions(page, perPage, search, status, dates, displayStatus),
    placeholderData: keepPreviousData,
    enabled,
  })
  return {
    data: (query.data?.data ?? []).map(toPurchaseRequisition),
    meta: query.data?.meta,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
  }
}

/** Tab counts per display status, counted on ERP-BE across every requisition. */
export function usePurchaseRequisitionCounts(search?: string, dates: DateRangeParams = {}) {
  const query = useQuery({
    queryKey: ['purchase-requisitions', 'counts', search ?? '', dates],
    queryFn: async () => (await getPurchaseRequisitionCounts(search, dates)).data,
    placeholderData: keepPreviousData,
  })
  return query.data ?? {}
}

/** Approved requisitions for the "build enquiry from requisitions" picker, in
 *  the shape usePagedLookup expects: filtered, searched and paged on ERP-BE, so
 *  an approved requisition is reachable however old it is. */
export function useApprovedRequisitionLookup(
  page = 1,
  perPage = 50,
  { search, enabled = true }: LookupOptions = {},
) {
  return usePurchaseRequisitions(page, perPage, enabled, search, 'APPROVED')
}

export function usePurchaseRequisition(id: string | undefined) {
  const query = useQuery({ ...requisitionQuery(id), enabled: !!id })
  return {
    data: query.data ? toPurchaseRequisition(query.data) : undefined,
    isLoading: query.isLoading,
  }
}

export function usePurchaseRequisitionsByIds(ids: string[]) {
  return useQueries({
    queries: ids.map(id => requisitionQuery(id)),
    combine: results => results.flatMap(r => (r.data ? [toPurchaseRequisition(r.data)] : [])),
  })
}

export function useCreatePurchaseRequisition() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: PurchaseRequisitionInput) => {
      const result = await createPurchaseRequisition(toCreatePayload(input))
      return toPurchaseRequisition(result.data)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['purchase-requisitions'] }),
  })
}

export function useUpdatePurchaseRequisition() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      payload,
      updatedAt,
    }: {
      id: string
      payload: Partial<PurchaseRequisitionInput>
      /** The record's `updatedAt` as the form loaded it; ERP-BE answers 409 if it changed since. */
      updatedAt?: string
    }) => {
      const result = await updatePurchaseRequisition(Number(id), {
        ...toUpdatePayload(payload),
        updated_at: updatedAt || undefined,
      })
      return toPurchaseRequisition(result.data)
    },
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['purchase-requisitions'] })
      queryClient.invalidateQueries({ queryKey: ['purchase-requisitions', variables.id] })
    },
  })
}

export function useApproveRequisition() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      toPurchaseRequisition((await approvePurchaseRequisition(Number(id))).data),
    onSuccess: (_result, id) => {
      queryClient.invalidateQueries({ queryKey: ['purchase-requisitions'] })
      queryClient.invalidateQueries({ queryKey: ['purchase-requisitions', id] })
    },
  })
}

export function useRejectRequisition() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) =>
      toPurchaseRequisition((await rejectPurchaseRequisition(Number(id), reason)).data),
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['purchase-requisitions'] })
      queryClient.invalidateQueries({ queryKey: ['purchase-requisitions', variables.id] })
    },
  })
}

export function useDeletePurchaseRequisition() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deletePurchaseRequisition(Number(id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['purchase-requisitions'] }),
  })
}
