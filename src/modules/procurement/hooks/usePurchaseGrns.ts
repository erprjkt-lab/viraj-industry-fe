import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  cancelGrn,
  createGrn,
  getGrn,
  listGrnItems,
  saveGrnItemQc,
  updateGrn,
} from '@/api/purchaseGrns'
import type { GrnItemListParams } from '@/api/purchaseGrns'
import type {
  ApiGrn,
  ApiGrnItem,
  ApiGrnItemRow,
  GrnPayload,
  GrnUpdatePayload,
  QcResultPayload,
} from '@/types/api/procurement'
import type { Grn, GrnItem, GrnItemRow, GrnLineStatus, GrnStatus } from '@/types/procurement'

export interface GrnItemInput {
  poItemId: string
  itemId: string
  gradeId?: string | null
  receivedQty: number
  commercialUnit?: string | null
  commercialQty?: number | null
  rate?: number | null
  batchNo?: string | null
  heatNo?: string | null
  serialNumbers?: string[] | null
  locationId: string
  remarks?: string
}

export interface GrnDirectInput {
  supplierId: string
  supplierDocNo?: string | null
  supplierDocDate?: string | null
  grnDate: string
  remarks?: string
  items: GrnItemInput[]
}

function toGrnItem(api: ApiGrnItem): GrnItem {
  return {
    id: String(api.id),
    grnId: String(api.grn_id),
    poItemId: String(api.po_item_id),
    itemId: String(api.item_id),
    itemName: api.item?.item_name,
    itemCode: api.item?.item_code,
    itemType: api.item?.item_type,
    orderedQty: api.po_item ? Number(api.po_item.ordered_qty) : undefined,
    gradeId: api.grade_id ? String(api.grade_id) : null,
    receivedQty: Number(api.received_qty),
    commercialUnit: api.commercial_unit,
    commercialQty: api.commercial_qty != null ? Number(api.commercial_qty) : null,
    rate: api.rate != null ? Number(api.rate) : null,
    batchNo: api.batch_no,
    heatNo: api.heat_no,
    heatVerified: api.heat_verified,
    serialNo: api.serial_no,
    locationId: String(api.location_id),
    locationName: api.location?.name,
    acceptedQty: api.accepted_qty != null ? Number(api.accepted_qty) : null,
    rejectedQty: api.rejected_qty != null ? Number(api.rejected_qty) : null,
    shortQty: api.short_qty != null ? Number(api.short_qty) : null,
    lineStatus: api.line_status as GrnLineStatus,
    hasApprovedInspectionReport: api.has_approved_inspection_report ?? false,
    remarks: api.remark ?? undefined,
  }
}

function toGrn(api: ApiGrn): Grn {
  return {
    id: String(api.id),
    grnNo: api.grn_no,
    supplierId: String(api.supplier_id),
    supplierName: api.supplier?.party_name,
    supplierDocNo: api.supplier_doc_no,
    supplierDocDate: api.supplier_doc_date,
    grnDate: api.grn_date,
    status: api.status as GrnStatus,
    remarks: api.remark ?? undefined,
    items: (api.items ?? []).map(toGrnItem),
    createdBy: api.created_by != null ? String(api.created_by) : '—',
    createdAt: api.created_at ?? '',
    updatedAt: api.updated_at ?? api.created_at ?? '',
  }
}

export function useGrn(id: string | undefined) {
  const query = useQuery({
    queryKey: ['grns', id],
    queryFn: async () => (await getGrn(Number(id))).data,
    enabled: !!id,
  })
  return { data: query.data ? toGrn(query.data) : undefined, isLoading: query.isLoading }
}

export function useCreateGrn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: GrnDirectInput) => {
      const payload: GrnPayload = {
        supplier_id: Number(input.supplierId),
        supplier_doc_no: input.supplierDocNo ?? null,
        supplier_doc_date: input.supplierDocDate ?? null,
        grn_date: input.grnDate,
        remark: input.remarks ?? null,
        items: input.items.map(item => ({
          po_item_id: Number(item.poItemId),
          item_id: Number(item.itemId),
          grade_id: item.gradeId ? Number(item.gradeId) : null,
          received_qty: item.receivedQty,
          commercial_unit: item.commercialUnit ?? null,
          commercial_qty: item.commercialQty ?? null,
          rate: item.rate ?? null,
          batch_no: item.batchNo ?? null,
          heat_no: item.heatNo ?? null,
          serial_numbers: item.serialNumbers ?? null,
          location_id: Number(item.locationId),
          remark: item.remarks ?? null,
        })),
      }
      return toGrn((await createGrn(payload)).data)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['grns'] })
      queryClient.invalidateQueries({ queryKey: ['purchase-orders'] })
    },
  })
}

export interface GrnUpdateInput {
  supplierId?: string
  supplierDocNo?: string | null
  supplierDocDate?: string | null
  grnDate?: string
  remarks?: string
}

export function useUpdateGrn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      payload,
      updatedAt,
    }: {
      id: string
      payload: GrnUpdateInput
      /** The record's `updatedAt` as the form loaded it; ERP-BE answers 409 if it changed since. */
      updatedAt?: string
    }) => {
      const body: GrnUpdatePayload & { updated_at?: string } = {
        updated_at: updatedAt || undefined,
        supplier_id: payload.supplierId ? Number(payload.supplierId) : undefined,
        supplier_doc_no: payload.supplierDocNo ?? undefined,
        supplier_doc_date: payload.supplierDocDate ?? undefined,
        grn_date: payload.grnDate ?? undefined,
        remark: payload.remarks ?? undefined,
      }
      return toGrn((await updateGrn(Number(id), body)).data)
    },
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['grns'] })
      queryClient.invalidateQueries({ queryKey: ['grns', variables.id] })
    },
  })
}

export function useCancelGrn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => toGrn((await cancelGrn(Number(id))).data),
    onSuccess: (_result, id) => {
      queryClient.invalidateQueries({ queryKey: ['grns'] })
      queryClient.invalidateQueries({ queryKey: ['grns', id] })
      queryClient.invalidateQueries({ queryKey: ['purchase-orders'] })
      // Cancelling reverses any stock the GRN's QC posted.
      queryClient.invalidateQueries({ queryKey: ['stock-balance'] })
      queryClient.invalidateQueries({ queryKey: ['stock-ledger'] })
    },
  })
}

export function useSaveGrnItemQc() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      grnItemId,
      payload,
    }: {
      grnItemId: string
      grnId: string
      payload: QcResultPayload
    }) => toGrnItem((await saveGrnItemQc(Number(grnItemId), payload)).data),
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['grns'] })
      queryClient.invalidateQueries({ queryKey: ['grns', variables.grnId] })
      // A QC accept posts the accepted qty to stock (ERP-BE stockIn).
      queryClient.invalidateQueries({ queryKey: ['stock-balance'] })
      queryClient.invalidateQueries({ queryKey: ['stock-ledger'] })
    },
  })
}

const optionalNumber = (value: number | string | null) => (value != null ? Number(value) : null)

function toGrnItemRow(api: ApiGrnItemRow): GrnItemRow {
  return {
    id: String(api.id),
    grnId: String(api.grn_id),
    grnNo: api.grn_no,
    grnDate: api.grn_date,
    supplierId: String(api.supplier_id),
    supplierName: api.supplier_name ?? undefined,
    poNumber: api.po_number ?? undefined,
    itemId: String(api.item_id),
    itemCode: api.item_code ?? undefined,
    itemName: api.item_name ?? undefined,
    itemType: api.item_type ?? undefined,
    materialGrade: api.material_grade ?? undefined,
    receivedQty: Number(api.received_qty),
    rate: optionalNumber(api.rate),
    commercialUnit: api.commercial_unit ?? undefined,
    batchNo: api.batch_no ?? undefined,
    heatNo: api.heat_no ?? undefined,
    locationName: api.location_name ?? undefined,
    acceptedQty: optionalNumber(api.accepted_qty),
    billedQty: Number(api.billed_qty ?? 0),
    rejectedQty: optionalNumber(api.rejected_qty),
    lineStatus: api.line_status as GrnLineStatus,
    hasInspectionReport: api.has_inspection_report ?? false,
    hasApprovedInspectionReport: api.has_approved_inspection_report ?? false,
  }
}

// Item-wise (one row per GRN line) listing — server-side paginated.
export function useGrnItems(params: GrnItemListParams = {}, enabled = true) {
  const query = useQuery({
    queryKey: ['grns', 'items', params],
    queryFn: () => listGrnItems(params),
    placeholderData: keepPreviousData,
    enabled,
  })
  return {
    data: (query.data?.data ?? []).map(toGrnItemRow),
    meta: query.data?.meta,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
  }
}
