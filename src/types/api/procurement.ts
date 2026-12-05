import type { ApiDepartment, ApiEmployee } from './hr'
import type { ApiItemMaster, ApiLocation, ApiParty, ApiUom } from './masters'

// ---------- Purchase Requisition ----------

export interface ApiPurchaseRequisitionItem {
  id: number
  purchase_requisition_id: number
  item_id: number
  item?: ApiItemMaster
  item_description: string | null
  required_qty: number
  uom_id: number
  uom?: ApiUom
  required_date: string | null
  pending_qty: number
  remarks: string | null
}

export interface ApiPurchaseRequisition {
  id: number
  requisition_number: string
  requisition_date: string
  department_id: number | null
  department?: ApiDepartment
  priority: string
  status: string
  /** status, or ENQUIRY_CREATED for an approved PR whose items are all enquired. */
  display_status?: string
  remarks: string | null
  approved_by: number | null
  approved_by_employee?: ApiEmployee
  approved_at: string | null
  items?: ApiPurchaseRequisitionItem[]
  created_at: string | null
  updated_at?: string | null
  created_by: number | null
  updated_by: number | null
}

export interface PurchaseRequisitionItemPayload {
  item_id: number
  item_description?: string | null
  required_qty: number
  uom_id: number
  required_date?: string | null
  remarks?: string | null
}

export interface PurchaseRequisitionPayload {
  requisition_date?: string
  department_id?: number | null
  priority?: string
  remarks?: string | null
  items?: PurchaseRequisitionItemPayload[]
}

export interface CreatePurchaseRequisitionPayload extends PurchaseRequisitionPayload {
  requisition_date: string
  items: PurchaseRequisitionItemPayload[]
}

export type UpdatePurchaseRequisitionPayload = PurchaseRequisitionPayload

// ---------- Purchase Enquiry ----------

export interface ApiPurchaseEnquiryItem {
  id: number
  purchase_enquiry_id: number
  purchase_requisition_item_id: number | null
  source_pr_number?: string | null
  item_id: number
  item?: ApiItemMaster
  item_description: string | null
  required_qty: number
  uom_id: number
  uom?: ApiUom
  required_date: string | null
  preferred_delivery_date: string | null
  remarks: string | null
}

export interface ApiPurchaseEnquirySupplier {
  id: number
  purchase_enquiry_id: number
  supplier_id: number
  supplier?: ApiParty
  supplier_status: string
  sent_at: string | null
  response_received_at: string | null
  remarks: string | null
  quotation?: ApiSupplierQuotation
  created_by: number | null
  updated_by: number | null
}

export interface ApiPurchaseEnquiry {
  id: number
  enquiry_number: string
  /** The PO raised from this enquiry (ERP-BE 915e7f3). */
  purchase_order_id?: number | null
  enquiry_date: string
  enquiry_due_date: string | null
  priority: string
  status: string
  remarks: string | null
  items?: ApiPurchaseEnquiryItem[]
  suppliers?: ApiPurchaseEnquirySupplier[]
  created_at: string | null
  created_by: number | null
  updated_by: number | null
}

export interface PurchaseEnquiryItemPayload {
  purchase_requisition_item_id?: number | null
  item_id: number
  item_description?: string | null
  required_qty: number
  uom_id: number
  required_date?: string | null
  preferred_delivery_date?: string | null
  remarks?: string | null
}

export interface PurchaseEnquiryManualPayload {
  enquiry_date: string
  enquiry_due_date?: string | null
  priority?: string
  remarks?: string | null
  supplier_ids: number[]
  items: PurchaseEnquiryItemPayload[]
}

export interface PurchaseEnquiryFromRequisitionsPayload {
  purchase_requisition_ids: number[]
  supplier_ids: number[]
  enquiry_date?: string
  enquiry_due_date?: string | null
  priority?: string
  remarks?: string | null
}

export interface PurchaseEnquiryUpdatePayload {
  enquiry_date?: string
  enquiry_due_date?: string | null
  priority?: string
  remarks?: string | null
  supplier_ids?: number[]
  items?: PurchaseEnquiryItemPayload[]
}

export interface SelectSupplierPayload {
  supplier_id: number
  quotation_id: number
  remarks?: string | null
}

// ---------- Supplier Quotation ----------

export interface ApiSupplierQuotationItem {
  id: number
  supplier_quotation_id: number
  purchase_enquiry_item_id: number | null
  item_id: number
  item?: ApiItemMaster
  quoted_qty: number
  uom_id: number
  uom?: ApiUom
  rate: number
  discount_percent: number
  discount_amount: number
  tax_percent: number
  tax_amount: number
  line_total: number
  delivery_date: string | null
  remarks: string | null
}

export interface ApiSupplierQuotation {
  id: number
  purchase_enquiry_id: number
  purchase_enquiry_supplier_id: number | null
  supplier?: ApiParty
  quotation_number: string
  quotation_date: string
  valid_until: string | null
  currency_id: number | null
  payment_terms: string | null
  delivery_terms: string | null
  freight_amount: number
  other_charges: number
  total_amount: number
  status: string
  remarks: string | null
  items?: ApiSupplierQuotationItem[]
  created_by: number | null
  updated_by: number | null
}

export interface SupplierQuotationItemPayload {
  purchase_enquiry_item_id?: number | null
  item_id: number
  quoted_qty: number
  uom_id: number
  rate: number
  discount_percent?: number
  tax_percent?: number
  delivery_date?: string | null
  remarks?: string | null
}

// PUT /quotations/{id}. Everything is `sometimes` on the BE, and
// purchase_enquiry_supplier_id is deliberately absent: ERP-BE rejects any attempt
// to re-point a recorded quotation at a different supplier (422), because that
// bypassed its one-quotation-per-supplier guard.
export type SupplierQuotationUpdatePayload = Partial<
  Omit<SupplierQuotationPayload, 'purchase_enquiry_supplier_id'>
>

export interface SupplierQuotationPayload {
  purchase_enquiry_supplier_id: number
  quotation_number?: string | null
  quotation_date: string
  valid_until?: string | null
  payment_terms?: string | null
  delivery_terms?: string | null
  freight_amount?: number
  other_charges?: number
  remarks?: string | null
  items: SupplierQuotationItemPayload[]
}

// Custom shape returned by GET purchase-enquiries/{id}/quotation-comparison —
// pre-grouped by PE item, not a standard resource.
export interface ApiQuotationComparisonQuote {
  supplier_quotation_id: number
  supplier_id: number
  supplier_name: string | null
  supplier_code: string | null
  quoted_qty: number
  uom: string | null
  rate: number
  discount_percent: number
  discount_amount: number
  tax_percent: number
  tax_amount: number
  freight_amount: number
  other_charges: number
  line_total: number
  delivery_date: string | null
  valid_until: string | null
  payment_terms: string | null
  delivery_terms: string | null
}

export interface ApiQuotationComparisonRow {
  purchase_enquiry_item_id: number
  item_id: number | null
  item_name: string | null
  source_pr_number: string | null
  required_qty: number | null
  quotes: ApiQuotationComparisonQuote[]
}

// ---------- Purchase Order ----------

export interface ApiPurchaseOrderItem {
  id: number
  purchase_order_id: number
  supplier_quotation_item_id: number | null
  purchase_enquiry_item_id: number | null
  item_id: number
  item?: ApiItemMaster
  ordered_qty: number
  uom_id: number
  uom?: ApiUom
  rate: number
  discount_percent: number
  discount_amount: number
  tax_percent: number
  tax_amount: number
  line_total: number
  delivery_date: string | null
  remarks: string | null
}

export interface ApiPurchaseOrder {
  id: number
  po_number: string
  po_date: string
  supplier_id: number
  supplier?: ApiParty
  purchase_enquiry_id: number | null
  purchase_enquiry_supplier_id: number | null
  currency_id: number | null
  payment_terms: string | null
  delivery_terms: string | null
  freight_amount: number
  other_charges: number
  taxable_amount: number
  tax_amount: number
  net_amount: number
  status: string
  remarks: string | null
  items?: ApiPurchaseOrderItem[]
  created_by: number | null
  updated_by: number | null
  approved_by: number | null
  created_at: string | null
  updated_at?: string | null
}

export interface PurchaseOrderItemPayload {
  item_id: number
  ordered_qty: number
  uom_id: number
  rate: number
  discount_percent?: number
  tax_percent?: number
  delivery_date?: string | null
  remarks?: string | null
}

export interface PurchaseOrderPayload {
  po_date: string
  supplier_id: number
  payment_terms?: string | null
  delivery_terms?: string | null
  freight_amount?: number
  other_charges?: number
  remarks?: string | null
  items: PurchaseOrderItemPayload[]
}

export interface PurchaseOrderUpdatePayload {
  po_date?: string
  supplier_id?: number
  currency_id?: number | null
  payment_terms?: string | null
  delivery_terms?: string | null
  freight_amount?: number
  other_charges?: number
  remarks?: string | null
  items?: PurchaseOrderItemPayload[]
}

// ---------- GRN (Goods Receipt Note) ----------

export interface ApiGrnItem {
  id: number
  grn_id: number
  po_item_id: number
  po_item?: ApiPurchaseOrderItem
  item_id: number
  item?: ApiItemMaster
  grade_id: number | null
  received_qty: number
  commercial_unit: string | null
  commercial_qty: number | null
  rate: number | null
  batch_no: string | null
  heat_no: string | null
  heat_verified: boolean | null
  serial_no: string | null
  location_id: number
  location?: ApiLocation
  accepted_qty: number | null
  rejected_qty: number | null
  short_qty: number | null
  inspected_by: number | null
  inspected_at: string | null
  test_report_id: number | null
  stock_movement_id: number | null
  line_status: number
  remark: string | null
  /** Counted by ERP-BE's GrnRepository (report_type = IIR, status = approved),
   *  so the line can show its IIR state without a request of its own. */
  has_approved_inspection_report?: boolean
}

export interface ApiGrn {
  id: number
  grn_no: string
  supplier_id: number
  supplier?: ApiParty
  supplier_doc_no: string | null
  supplier_doc_date: string | null
  grn_date: string
  status: number
  remark: string | null
  items?: ApiGrnItem[]
  created_at: string | null
  updated_at?: string | null
  created_by: number | null
  updated_by: number | null
}

export interface GrnItemPayload {
  po_item_id: number
  item_id: number
  grade_id?: number | null
  received_qty: number
  commercial_unit?: string | null
  commercial_qty?: number | null
  rate?: number | null
  batch_no?: string | null
  heat_no?: string | null
  serial_numbers?: string[] | null
  location_id: number
  remark?: string | null
}

export interface GrnPayload {
  supplier_id: number
  supplier_doc_no?: string | null
  supplier_doc_date?: string | null
  grn_date: string
  remark?: string | null
  items: GrnItemPayload[]
}

export interface GrnUpdatePayload {
  supplier_id?: number
  supplier_doc_no?: string | null
  supplier_doc_date?: string | null
  grn_date?: string
  remark?: string | null
}

export interface QcResultPayload {
  accepted_qty?: number | null
  rejected_qty?: number | null
  short_qty?: number | null
  heat_verified?: boolean | null
  remark?: string | null
}

// ---------- Item-wise (flat) listings — GET /grn-items, /purchase-order-items, /purchase-enquiry-items ----------
// One row per item line, already joined with its header + item master by the BE
// (*ItemListResource). Numeric columns can arrive as decimal strings.

export interface ApiGrnItemRow {
  id: number
  grn_id: number
  grn_no: string
  grn_date: string
  supplier_id: number
  supplier_name: string | null
  po_item_id: number | null
  po_number: string | null
  item_id: number
  item_code: string | null
  item_name: string | null
  item_type: string | null
  grade_id: number | null
  material_grade: string | null
  received_qty: number | string
  commercial_unit: string | null
  commercial_qty: number | string | null
  rate: number | string | null
  batch_no: string | null
  heat_no: string | null
  heat_verified: boolean | null
  serial_no: string | null
  location_id: number | null
  location_code: string | null
  location_name: string | null
  accepted_qty: number | string | null
  /** Qty already billed on purchase invoices (ERP-BE 913e6af). */
  billed_qty?: number | string | null
  rejected_qty: number | string | null
  short_qty: number | string | null
  line_status: number
  remark: string | null
  has_inspection_report?: boolean
  /** An approved incoming inspection (IIR) is on file for this line. */
  has_approved_inspection_report?: boolean
}

export interface ApiPurchaseOrderItemRow {
  id: number
  purchase_order_id: number
  po_number: string
  po_date: string
  po_status: string
  supplier_id: number
  supplier_name: string | null
  supplier_quotation_item_id: number | null
  purchase_enquiry_item_id: number | null
  item_id: number
  item_code: string | null
  item_name: string | null
  item_type: string | null
  /** ERP-BE 56d465d — absent on a server not yet carrying it. */
  batch_tracking?: boolean
  heat_tracking?: boolean
  serial_tracking?: boolean
  ordered_qty: number | string
  received_qty: number | string
  pending_qty: number
  uom_id: number | null
  uom_name: string | null
  uom_code: string | null
  rate: number | string
  discount_percent: number | string | null
  tax_percent: number | string | null
  line_total: number | string
  delivery_date: string | null
  remarks: string | null
}

export interface ApiPurchaseEnquiryItemRow {
  id: number
  purchase_enquiry_id: number
  enquiry_number: string
  enquiry_date: string
  enquiry_due_date: string | null
  priority: string
  enquiry_status: string
  item_id: number
  item_code: string | null
  item_name: string | null
  item_type: string | null
  item_description: string | null
  required_qty: number | string
  uom_id: number | null
  uom_name: string | null
  uom_code: string | null
  required_date: string | null
  preferred_delivery_date: string | null
  remarks: string | null
  /** Order raised from this enquiry, if any. */
  purchase_order_id?: number | null
  purchase_order_number?: string | null
}

// ---------- Purchase Invoice — GET/POST /purchase-invoices, /purchase-invoices/from-grn ----------
// Vendor AP bill. Never moves stock (that happened at GRN QC-accept); a GRN-linked
// line reserves billed_qty on its grn_item, bounded by accepted_qty.

export interface ApiPurchaseInvoiceItem {
  id: number
  grn_item_id: number | null
  item_id: number
  item_code?: string | null
  item_name?: string | null
  uom_id: number
  uom_name?: string | null
  qty: number | string
  rate: number | string
  /** Set only when the billed rate overrides the GRN line's rate. */
  grn_rate: number | string | null
  discount_percent: number | string | null
  discount_amount: number | string | null
  tax_percent: number | string | null
  tax_amount: number | string | null
  line_total: number | string
  item_remark: string | null
}

export interface ApiPurchaseInvoice {
  id: number
  invoice_number: string
  supplier_id: number
  supplier_name?: string | null
  supplier_invoice_no: string | null
  supplier_invoice_date: string | null
  invoice_date: string | null
  taxable_amount: number | string | null
  tax_amount: number | string | null
  net_amount: number | string | null
  status: string
  remarks: string | null
  items?: ApiPurchaseInvoiceItem[]
  created_at: string | null
  created_by: number | null
  updated_by: number | null
}

interface PurchaseInvoiceHeaderPayload {
  supplier_invoice_no?: string | null
  supplier_invoice_date?: string | null
  remarks?: string | null
}

export interface PurchaseInvoiceItemPayload {
  item_id: number
  uom_id: number
  qty: number
  rate: number
  discount_percent?: number | null
  tax_percent?: number | null
  item_remark?: string | null
}

export interface PurchaseInvoicePayload extends PurchaseInvoiceHeaderPayload {
  supplier_id: number
  invoice_date: string
  items: PurchaseInvoiceItemPayload[]
}

export interface PurchaseInvoiceFromGrnItemPayload {
  grn_item_id: number
  qty: number
  /** Omit to bill at the GRN line's rate. */
  rate?: number | null
  discount_percent?: number | null
  tax_percent?: number | null
  item_remark?: string | null
}

export interface PurchaseInvoiceFromGrnPayload extends PurchaseInvoiceHeaderPayload {
  invoice_date?: string | null
  items: PurchaseInvoiceFromGrnItemPayload[]
}
