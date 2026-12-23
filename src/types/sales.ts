import type { BaseEntity, ID } from './index'

export type SalesEnquiryStatus = 'OPEN' | 'QUOTED' | 'CLOSED'

export type SalesEnquiryItemStatus = 'OPEN' | 'QUOTED' | 'CLOSED'

export type FeasibleStatus = 'PENDING' | 'FEASIBLE' | 'NOT_FEASIBLE'

export type SalesQuotationStatus = 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'REVISED'

export type SalesOrderStatus = 'DRAFT' | 'CONFIRMED' | 'CLOSED' | 'CANCELLED'

export interface SalesEnquiryItem {
  id: ID
  itemId: ID
  itemCode?: string
  itemName?: string
  uomId: ID | null
  uomName?: string
  qty: number
  annualVolume?: number | null
  drawingNo?: string | null
  processRoute?: string | null
  fgWeight?: number | null
  grossWeight?: number | null
  drawingReceived: boolean
  feasibleStatus: FeasibleStatus
  itemRemark?: string | null
  status: SalesEnquiryItemStatus
}

export interface SalesEnquiry extends BaseEntity {
  enquiryNumber: string
  enquiryDate: string
  partyId: ID
  partyName?: string
  refBy?: string | null
  refNo?: string | null
  status: SalesEnquiryStatus
  remarks?: string | null
  items: SalesEnquiryItem[]
  createdBy: string
}

export interface SalesQuotationItem {
  id: ID
  salesEnquiryItemId?: ID | null
  itemId: ID
  itemCode?: string
  itemName?: string
  uomId: ID | null
  uomName?: string
  qty: number
  rate: number
  toolCost: number
  gaugeCost: number
  sampleCost: number
  discountPercent: number
  discountAmount: number
  taxPercent: number
  taxAmount: number
  lineTotal: number
  deliveryTime?: string | null
  drawingRevNo?: string | null
  itemRemark?: string | null
}

export interface SalesQuotation extends BaseEntity {
  quotationNumber: string
  salesEnquiryId?: ID | null
  partyId: ID
  partyName?: string
  partyStateCode?: string | null
  gstin?: string | null
  gstType?: string | null
  quotationDate: string
  validUntil?: string | null
  revisionNo: number
  previousQuotationId?: ID | null
  status: SalesQuotationStatus
  remarks?: string | null
  items: SalesQuotationItem[]
  /** Summed from line totals — the API exposes no header-level total. */
  netAmount: number
  createdBy: string
}

export interface SalesOrderItem {
  id: ID
  salesQuotationItemId?: ID | null
  itemId: ID
  itemCode?: string
  itemName?: string
  uomId: ID | null
  uomName?: string
  qty: number
  rate: number
  quotedRate?: number | null
  discountPercent: number
  discountAmount: number
  taxPercent: number
  taxAmount: number
  lineTotal: number
  committedDate?: string | null
  itemRemark?: string | null
}

export interface SalesOrder extends BaseEntity {
  orderNumber: string
  salesQuotationId?: ID | null
  partyId: ID
  partyName?: string
  partyStateCode?: string | null
  gstin?: string | null
  gstType?: string | null
  orderDate: string
  customerPoNo?: string | null
  customerPoDate?: string | null
  status: SalesOrderStatus
  approvedBy?: string | null
  remarks?: string | null
  items: SalesOrderItem[]
  /** Summed from line totals — the API exposes no header-level total. */
  netAmount: number
  createdBy: string
}

export type DeliveryChallanStatus = 'DISPATCHED' | 'CANCELLED'

export interface DeliveryChallanItemStock {
  id: ID
  locationId: ID
  locationName?: string
  batchNo: string | null
  heatNo: string | null
  serialNo: string | null
  qty: number
}

export interface DeliveryChallanItem {
  id: ID
  salesOrderItemId?: ID | null
  salesOrderId?: ID | null
  itemId: ID
  itemCode?: string
  itemName?: string
  uomId: ID | null
  uomName?: string
  dispatchQty: number
  rate: number
  orderRate?: number | null
  discountPercent: number
  discountAmount: number
  taxPercent: number
  taxAmount: number
  lineTotal: number
  billedQty: number
  itemRemark?: string | null
  stocks: DeliveryChallanItemStock[]
}

export interface DeliveryChallan extends BaseEntity {
  challanNumber: string
  partyId: ID
  partyName?: string
  partyStateCode?: string | null
  gstin?: string | null
  gstType?: string | null
  challanDate: string
  vehicleNo?: string | null
  lrNo?: string | null
  lrDate?: string | null
  transporterName?: string | null
  status: DeliveryChallanStatus
  remarks?: string | null
  items: DeliveryChallanItem[]
  /** Summed from line totals — the API exposes no header-level total. */
  netAmount: number
  createdBy: string
}

// Flat item-wise rows for the list pages (GET /sales-enquiry-items, /sales-order-items,
// /delivery-challan-items). Header ids are kept so row actions can target the document.

export interface SalesEnquiryItemRow {
  id: ID
  salesEnquiryId: ID
  enquiryNumber: string
  enquiryDate: string
  status: SalesEnquiryStatus
  partyId: ID
  partyName?: string
  itemId: ID
  itemCode?: string
  itemName?: string
  uomName?: string
  qty: number
  feasibleStatus: FeasibleStatus
}

export interface SalesOrderItemRow {
  id: ID
  salesOrderId: ID
  orderNumber: string
  orderDate: string
  status: SalesOrderStatus
  partyId: ID
  partyName?: string
  fromQuotation: boolean
  itemId: ID
  itemCode?: string
  itemName?: string
  uomName?: string
  qty: number
  rate: number
  lineTotal: number
  committedDate?: string
  /** Still to be put on a new job card; only when asked for (withJobCardQty). */
  remainingQty?: number
}

/** A sales order line with how far its linked job cards have got. */
export interface SalesOrderProductionRow extends SalesOrderItemRow {
  /** Put on job cards. */
  jobCardQty: number
  /** Ordered but not on any job card yet. */
  notStartedQty: number
  /** Finished and received into store. */
  producedQty: number
  /** Ordered minus produced. */
  pendingQty: number
}

export interface DeliveryChallanItemRow {
  id: ID
  deliveryChallanId: ID
  challanNumber: string
  challanDate: string
  status: DeliveryChallanStatus
  partyId: ID
  partyName?: string
  itemId: ID
  itemCode?: string
  itemName?: string
  uomName?: string
  dispatchQty: number
  rate: number
  lineTotal: number
  billedQty: number
}

export type SalesInvoiceStatus = 'DRAFT' | 'POSTED' | 'CANCELLED'

export interface SalesInvoiceItemStock {
  id: ID
  locationId: ID
  locationName?: string
  batchNo: string | null
  heatNo: string | null
  serialNo: string | null
  qty: number
}

export interface SalesInvoiceItem {
  id: ID
  deliveryChallanItemId: ID | null
  itemId: ID
  itemCode?: string
  itemName?: string
  uomId: ID | null
  uomName?: string
  qty: number
  rate: number
  challanRate: number | null
  discountPercent: number
  discountAmount: number
  taxPercent: number
  taxAmount: number
  lineTotal: number
  itemRemark: string | null
  stocks: SalesInvoiceItemStock[]
}

export interface SalesInvoice {
  id: ID
  invoiceNumber: string
  salesOrderId: ID | null
  partyId: ID
  partyName?: string
  partyStateCode: string | null
  gstin: string | null
  gstType: string | null
  vehicleNo: string | null
  transportMode: string | null
  ewayBillNo: string | null
  invoiceDate: string
  taxableAmount: number
  taxAmount: number
  roundOff: number
  netAmount: number
  status: SalesInvoiceStatus
  remarks: string | null
  items: SalesInvoiceItem[]
  createdBy: string
  createdAt: string
}

export interface SalesInvoiceItemRow {
  id: ID
  salesInvoiceId: ID
  invoiceNumber: string
  invoiceDate: string
  status: SalesInvoiceStatus
  partyId: ID
  partyName?: string
  itemId: ID
  itemCode?: string
  itemName?: string
  uomName?: string
  qty: number
  rate: number
  lineTotal: number
}

export type CustomerPriceStatus = 'upcoming' | 'current' | 'old'

/** One entry in a customer's price history for an item. */
export interface CustomerItemPrice {
  id: ID
  partyId: ID
  partyName?: string
  itemId: ID
  itemCode?: string
  itemName?: string
  rate: number
  effectiveFrom: string
  effectiveTo?: string
  status: CustomerPriceStatus
  /** Only the newest entry can be edited or deleted. */
  isLatest: boolean
  remark?: string
}
