import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  cancelPurchaseInvoice,
  createPurchaseInvoice,
  createPurchaseInvoiceFromGrn,
  deletePurchaseInvoice,
  getPurchaseInvoice,
  listPurchaseInvoices,
  postPurchaseInvoice,
} from '@/api/purchaseInvoices'
import type { PurchaseInvoiceListParams } from '@/api/purchaseInvoices'
import type {
  ApiPurchaseInvoice,
  ApiPurchaseInvoiceItem,
  PurchaseInvoiceFromGrnPayload,
  PurchaseInvoicePayload,
} from '@/types/api/procurement'
import type {
  PurchaseInvoice,
  PurchaseInvoiceItem,
  PurchaseInvoiceStatus,
} from '@/types/procurement'

const num = (value: number | string | null | undefined) => (value != null ? Number(value) : 0)

function toItem(api: ApiPurchaseInvoiceItem): PurchaseInvoiceItem {
  return {
    id: String(api.id),
    grnItemId: api.grn_item_id ? String(api.grn_item_id) : null,
    itemId: String(api.item_id),
    itemCode: api.item_code ?? undefined,
    itemName: api.item_name ?? undefined,
    uomName: api.uom_name ?? undefined,
    qty: num(api.qty),
    rate: num(api.rate),
    grnRate: api.grn_rate != null ? Number(api.grn_rate) : null,
    discountPercent: num(api.discount_percent),
    discountAmount: num(api.discount_amount),
    taxPercent: num(api.tax_percent),
    taxAmount: num(api.tax_amount),
    lineTotal: num(api.line_total),
    itemRemark: api.item_remark,
  }
}

export function toPurchaseInvoice(api: ApiPurchaseInvoice): PurchaseInvoice {
  return {
    id: String(api.id),
    invoiceNumber: api.invoice_number,
    supplierId: String(api.supplier_id),
    supplierName: api.supplier_name ?? undefined,
    supplierInvoiceNo: api.supplier_invoice_no,
    supplierInvoiceDate: api.supplier_invoice_date,
    invoiceDate: api.invoice_date ?? '',
    taxableAmount: num(api.taxable_amount),
    taxAmount: num(api.tax_amount),
    netAmount: num(api.net_amount),
    status: api.status as PurchaseInvoiceStatus,
    remarks: api.remarks,
    items: (api.items ?? []).map(toItem),
    createdAt: api.created_at ?? '',
  }
}

export function usePurchaseInvoices(params: PurchaseInvoiceListParams = {}) {
  const query = useQuery({
    queryKey: ['purchase-invoices', params],
    queryFn: () => listPurchaseInvoices(params),
    placeholderData: keepPreviousData,
  })
  return {
    data: (query.data?.data ?? []).map(toPurchaseInvoice),
    meta: query.data?.meta,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
  }
}

export function usePurchaseInvoice(id: string | undefined) {
  const query = useQuery({
    queryKey: ['purchase-invoices', id],
    queryFn: async () => (await getPurchaseInvoice(Number(id))).data,
    select: toPurchaseInvoice,
    enabled: !!id,
  })
  return { data: query.data, isLoading: query.isLoading }
}

function useInvalidateInvoices() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: ['purchase-invoices'] })
    // GRN-linked lines move billed_qty on their grn_items. No stock effect.
    queryClient.invalidateQueries({ queryKey: ['grns'] })
  }
}

export function useCreatePurchaseInvoice() {
  const invalidate = useInvalidateInvoices()
  return useMutation({
    mutationFn: async (payload: PurchaseInvoicePayload) =>
      toPurchaseInvoice((await createPurchaseInvoice(payload)).data),
    onSuccess: invalidate,
  })
}

export function useCreatePurchaseInvoiceFromGrn() {
  const invalidate = useInvalidateInvoices()
  return useMutation({
    mutationFn: async (payload: PurchaseInvoiceFromGrnPayload) =>
      toPurchaseInvoice((await createPurchaseInvoiceFromGrn(payload)).data),
    onSuccess: invalidate,
  })
}

export function usePostPurchaseInvoice() {
  const invalidate = useInvalidateInvoices()
  return useMutation({
    mutationFn: async (id: string) =>
      toPurchaseInvoice((await postPurchaseInvoice(Number(id))).data),
    onSuccess: invalidate,
  })
}

export function useCancelPurchaseInvoice() {
  const invalidate = useInvalidateInvoices()
  return useMutation({
    mutationFn: async (id: string) =>
      toPurchaseInvoice((await cancelPurchaseInvoice(Number(id))).data),
    onSuccess: invalidate,
  })
}

export function useDeletePurchaseInvoice() {
  const invalidate = useInvalidateInvoices()
  return useMutation({
    mutationFn: (id: string) => deletePurchaseInvoice(Number(id)),
    onSuccess: invalidate,
  })
}
