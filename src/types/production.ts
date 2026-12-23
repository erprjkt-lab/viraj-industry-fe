import type { CostingFormulaType } from '@/types/api/production'
import type { BaseEntity, Status } from './index'

export interface Process extends BaseEntity {
  processName: string
  processCode?: string
  cycleTime?: number
  inspectionRequired: boolean
  status: Status
}

export interface ItemProcessRouteStep {
  id: string
  processId: string
  processName: string
  sequenceNo: number
  cycleTimeSeconds?: number
  isOptional: boolean
}

export type JobCardStatus = 'draft' | 'in_progress' | 'on_hold' | 'completed' | 'closed'
export type ManufacturingRoute = 'standard' | 'rework' | 'sample'

export interface JobCardRouteStep {
  id: string
  processId: string
  processName: string
  sequenceNo: number
}

export interface JobCardBomRequirement {
  id: string
  componentItemId: string
  componentName: string
  requiredQty: number
  issuedQty: number
  returnedQty: number
}

export interface ProductionReceipt {
  id: string
  itemName: string
  storeLocationId: string
  storeLocationName: string
  receivedQty: number
  receivedAt: string
}

export interface MaterialSummaryRow {
  componentItemId: string
  componentName: string
  componentCode: string
  requiredQty: number
  issuedQty: number
  /** Consumed by production so far — derived by ERP-BE, cannot be returned. */
  usedQty: number
  returnedQty: number
  /** Issued but neither used nor returned: the most that may still be returned. */
  pendingUsedQty: number
}

export interface MaterialReturn {
  id: string
  componentItemId?: string
  componentName: string
  storeLocationId: string
  storeLocationName: string
  batchNo?: string
  heatNo?: string
  returnedQty: number
  returnDate: string
}

export interface MaterialIssue {
  id: string
  componentItemId?: string
  componentName: string
  storeLocationId: string
  storeLocationName: string
  batchNo?: string
  heatNo?: string
  issuedQty: number
  issueDate: string
}

export interface JobCardAcceptance {
  id: string
  movementId: string
  acceptedQty: number
  shortQty: number
  acceptedAt: string
}

export interface JobCardMovement {
  id: string
  fromProcessId: string
  fromProcessName: string
  toProcessId: string
  toProcessName: string
  /** Set when ERP-BE auto-created this movement by approving a Rework review. */
  reworkReviewId: string | null
  isRework: boolean
  movedQty: number
  movedAt: string
  acceptances: JobCardAcceptance[]
}

export type PerformedByType = 'in_house' | 'outsourced'

export interface ProcessLog {
  id: string
  processId: string
  processName: string
  performedByType: PerformedByType
  processorName: string
  operatorName: string
  shiftName: string
  logDate: string
  okQty: number
  rejectedQty: number
  bypassedQty: number
  inboundChallanItemId?: string
  /** The approved Rework review this log re-processes qty for, if any. */
  inboundReworkReviewId?: string
  isRework: boolean
  remark?: string
}

export type ChallanRequestStatus = 'pending' | 'fulfilled'

export interface ChallanRequest {
  id: string
  jobCardId: string
  jobCardNumber?: string
  itemName?: string
  processId: string
  processName: string
  requestedQty: number
  dispatchedQty: number
  consumedQty: number
  pendingQty: number
  /** Raised from the rework table: its qty comes out of the rework bucket. */
  isRework: boolean
  status: ChallanRequestStatus
  requestedByName?: string
  requestedAt?: string
}

export type ChallanStatus = 'open' | 'received' | 'closed'

export interface ChallanItem {
  id: string
  challanId: string
  challanRequestId: string
  jobCardId: string
  jobCardNumber?: string
  itemName?: string
  /** Sent out to redo rejected qty rather than to process fresh qty. */
  isRework: boolean
  processId: string
  processName: string
  dispatchedQty: number
  receivedQty: number
  rejectedQty: number
  outstandingQty: number
  rate?: number
  amount?: number
}

export interface Challan {
  id: string
  challanNumber: string
  challanDate: string
  destinationPartyId: string
  destinationPartyName: string
  status: ChallanStatus
  items: ChallanItem[]
}

export interface JobCardQtyRevision {
  id: string
  oldQty: number
  newQty: number
  /** Set when the revision also added, changed or removed the sales order link. */
  salesOrderChange?: { from?: string; to?: string }
  reason: string
  revisedAt: string | null
}

export interface JobCard {
  id: string
  jobCardNumber: string
  jobCardDate: string
  targetDate: string
  partyId?: string
  partyName?: string
  itemId: string
  itemName: string
  itemCavity?: number
  itemRevision?: string
  salesOrderLineId?: string
  salesOrderNumber?: string
  salesOrderLineQty?: number
  orderedQty: number
  manufacturingRoute: ManufacturingRoute
  outputLocationId: string
  outputLocationName?: string
  currentProcessId?: string
  currentProcessName?: string
  status: JobCardStatus
  remark?: string
  routes: JobCardRouteStep[]
}

export interface ItemBomLine {
  id: string
  componentItemId: string
  componentName: string
  quantityPerUnit: number
  uomId: string
  uomName: string
  scrapAllowancePercent?: number
  status: Status
}

export type InspectionParamType = 'product' | 'process'

export type RejectionStatus = 'PENDING' | 'REVIEWED'
export type RejectionDecision = 'REJECT' | 'REWORK'
export type RejectionOrigin = 'INHOUSE' | 'OUTSOURCE'
export type RejectionReviewStatus = 'SUBMITTED' | 'APPROVED'

export interface Rejection {
  id: string
  jobCardId: string
  jobCardNumber?: string
  jobCardDate?: string
  orderedQty?: number
  itemName?: string
  partyName?: string
  processId: string
  processName?: string
  processLogId?: string | null
  rejectedQty: number
  /** Only populated where the backend eager-loads reviews (list endpoints). */
  pendingQty?: number
  reasonCode?: string | null
  status: RejectionStatus
  createdAt?: string
}

/** One row per job card with pending rejections, totals summed on ERP-BE. */
export interface RejectionJobCardGroup {
  jobCardId: string
  jobCardNumber: string
  jobCardDate?: string
  orderedQty?: number
  itemName?: string
  partyName?: string
  processNames: string[]
  rejectedQtyTotal: number
  pendingQtyTotal: number
}

export interface RejectionReview {
  id: string
  rejectionId: string
  reviewedQty: number
  decision: RejectionDecision
  reasonId: string
  reasonName?: string
  originType?: RejectionOrigin | null
  machineId?: string | null
  machineName?: string
  vendorId?: string | null
  vendorName?: string
  challanItemId?: string | null
  challanNumber?: string
  reworkProcessId?: string | null
  reworkProcessName?: string
  status: RejectionReviewStatus
  reviewedBy?: string | null
  approvedBy?: string | null
  approvedAt?: string | null
  remark?: string | null
  createdAt?: string
}

export interface RejectionReason {
  id: string
  type: RejectionDecision
  reason: string
  code?: string | null
  status: Status
  createdAt?: string
}

export interface InspectionParameter {
  id: string
  processId: string
  processName: string
  paramType: InspectionParamType
  parameter: string
  specification: string
  min?: number
  max?: number
  machineTool?: string
  instrument?: string
  charClass?: string
  size?: string
  frequency?: number
  freqUnit?: 'Hrs' | 'Lot'
  reactionPlan?: string
  controlMethod?: string
  status: Status
}

/** One item a heat was poured into, with its own heat code and mould boxes. */
export interface FurnaceHeatLine {
  itemId?: string
  itemName?: string
  heatCode?: string
  mouldBoxNos?: string
}

/** The readings every heat row carries — one row of the Furnace Log Sheet. */
export interface FurnaceHeatReadings {
  /** The items this heat was poured into. itemId / heatCode / mouldBoxNos mirror the first. */
  lines?: FurnaceHeatLine[]
  itemId?: string
  heatCode?: string
  meltingScrapPct?: number
  meltingFoundryReturnPct?: number
  meltingMsKg?: number
  meltingC?: number
  meltingSi?: number
  meltingMn?: number
  furnaceTemp?: number
  ceMeter?: number
  ceC?: number
  ceSi?: number
  ceH?: number
  mouldBoxNos?: string
  remarks?: string
  /** HH:mm */
  loadingTime?: string
  heatingTime?: string
  pouringTime?: string
}

/** The sheet header, shared by every heat of one date + furnace. */
export interface FurnaceHeatCount {
  lifetimeTotal: number
  heatsSinceMaintenance: number
  /** Null when the machine has never had a completed maintenance. */
  lastMaintenanceAt: string | null
}

export interface FurnaceSheetHeader {
  logDate: string
  furnaceId: string
  supervisorId?: string
  gradeId?: string
  preparedBy?: string
  reviewedBy?: string
}

/** One heat, flattened with its sheet's header for the list. */
export interface FurnaceHeat extends FurnaceHeatReadings, FurnaceSheetHeader {
  id: string
  logId: string
  srNo: number
  sequenceNo: number
  itemName?: string
  furnaceName?: string
  supervisorName?: string
  gradeName?: string
  preparedByName?: string
  reviewedByName?: string
}

export interface LabourCost {
  id: string
  entryDate: string
  month: string
  year: number
  totalCasting: number
  totalSalary: number
  costPerKg?: number
}

export interface ItemCostingRow {
  id: string
  materialName: string
  formulaType: CostingFormulaType
  rate: number
  rate2: number
  batch: number
  useMaterial: number
  costing: number
}

export interface ItemCosting {
  id: string
  itemId: string
  itemName?: string
  itemCode?: string
  batch: number
  castingPrice: number
  totalCost: number
  difference: number
  rows: ItemCostingRow[]
  updatedAt?: string
}
