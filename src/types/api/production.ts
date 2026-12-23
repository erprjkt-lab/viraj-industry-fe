export interface ApiProcess {
  id: number
  process_name: string
  process_code: string | null
  cycle_time: number | null
  // Gates Final Inspection Report (FIR) creation server-side — a job card
  // step against a process with this false can only get an IPR, never a FIR.
  inspection_required: boolean
  status: number
  created_at?: string | null
  created_by?: number | null
  updated_by?: number | null
}

export interface CreateProcessPayload {
  process_name: string
  process_code?: string | null
  cycle_time?: number | null
  inspection_required?: boolean
  status?: number
}

export type UpdateProcessPayload = Partial<CreateProcessPayload>

export interface ApiItemProcessRouteStep {
  id: number
  item_id: number
  process_id: number
  process_name: string | null
  sequence_no: number
  cycle_time_seconds: number | null
  is_optional: boolean
  status: number
  created_at?: string | null
  created_by?: number | null
  updated_by?: number | null
}

export interface ItemProcessRouteStepInput {
  process_id: number
  cycle_time_seconds?: number | null
  is_optional?: boolean
}

export interface ApiItemBomLine {
  id: number
  item_id: number
  component_item_id: number
  component_name: string | null
  quantity_per_unit: number
  uom_id: number
  /** ERP-BE 1819a79 — absent on a server not yet carrying it. */
  uom_name?: string | null
  scrap_allowance_percent: number | null
  status: number
  created_at?: string | null
  created_by?: number | null
  updated_by?: number | null
}

export interface CreateItemBomLinePayload {
  component_item_id: number
  quantity_per_unit: number
  uom_id: number
  scrap_allowance_percent?: number | null
  status?: number
}

export type UpdateItemBomLinePayload = Partial<CreateItemBomLinePayload>

export interface ApiInspectionParameter {
  id: number
  item_id: number
  item_name: string | null
  process_id: number
  process_name: string | null
  param_type: number
  parameter: string
  specification: string
  min: number | string | null
  max: number | string | null
  machine_tool: string | null
  instrument: string | null
  char_class: string | null
  size: string | null
  frequency: number | string | null
  freq_unit: 'Hrs' | 'Lot' | null
  reaction_plan: string | null
  control_method: string | null
  status: number
  created_at?: string | null
  created_by?: number | null
  updated_by?: number | null
}

export interface CreateInspectionParameterPayload {
  /** Omitted for raw materials, which have no process route. */
  process_id?: number
  param_type: number
  parameter: string
  specification: string
  min?: number | null
  max?: number | null
  machine_tool?: string | null
  instrument?: string | null
  char_class?: string | null
  size?: string | null
  frequency?: number | null
  freq_unit?: 'Hrs' | 'Lot' | null
  reaction_plan?: string | null
  control_method?: string | null
  status?: number
}

export type UpdateInspectionParameterPayload = Partial<CreateInspectionParameterPayload>

export interface ApiJobCard {
  id: number
  job_card_number: string
  job_card_date: string | null
  target_date: string | null
  party_id: number | null
  party_name: string | null
  item_id: number
  item_name: string | null
  /** The finished good's current cavity. */
  item_cavity?: number | null
  item_revision: string | null
  sales_order_line_id: number | null
  /** Present when ERP-BE loaded the linked line (list and show both do). */
  sales_order_id?: number | null
  sales_order_number?: string | null
  sales_order_line_qty?: number | string | null
  plan_id: number | null
  ordered_qty: number
  manufacturing_route: number
  current_process_id: number | null
  current_process_name: string | null
  output_location_id: number
  output_location_name: string | null
  status: number
  remark: string | null
  // Only present on the single-record `show` endpoint — the list endpoint
  // does not eager-load routes.
  routes?: ApiJobCardRouteStep[]
  created_at?: string | null
  created_by?: number | null
  updated_by?: number | null
}

export interface ApiJobCardRouteStep {
  id: number
  process_id: number
  process_name: string | null
  sequence_no: number
}

export interface JobCardRouteStepInput {
  process_id: number
}

export interface ApiJobCardBomRequirement {
  id: number
  job_card_id: number
  process_id: number | null
  component_item_id: number
  component_name: string | null
  required_qty: number
  issued_qty: number
  returned_qty: number
}

/** GET job-cards/{id}/bom-requirements/material-summary. used_qty is derived by
 *  ERP-BE (ok+rejected logged at the first route step, scaled by
 *  required_qty/ordered_qty), not a stored column, and pending_used_qty is the
 *  ceiling a new material return may not exceed. */
/** A pull of last-step OK qty into store. Since ERP-BE made this an explicit
 *  action it is no longer tied 1:1 to a process log, so process_log_id is null
 *  on anything created through POST job-cards/{id}/production-receipts. */
export interface ApiProductionReceipt {
  id: number
  job_card_id: number
  process_log_id: number | null
  item_id: number
  item_name: string | null
  store_location_id: number
  store_location_name: string | null
  received_qty: number
  received_at: string | null
  stock_movement_id: number | null
}

export interface ApiMaterialSummaryRow {
  component_item_id: number
  component_name: string | null
  component_code: string | null
  required_qty: number
  issued_qty: number
  used_qty: number
  returned_qty: number
  pending_used_qty: number
}

export interface ApiMaterialReturn {
  id: number
  job_card_bom_requirement_id: number
  component_item_id: number | null
  component_name: string | null
  store_location_id: number
  store_location_name: string | null
  batch_no: string | null
  heat_no: string | null
  returned_qty: number
  return_date: string | null
  returned_by: number | null
  stock_movement_id: number | null
  created_at?: string | null
}

export interface CreateMaterialReturnPayload {
  component_item_id: number
  store_location_id: number
  batch_no?: string | null
  heat_no?: string | null
  returned_qty: number
  return_date?: string | null
}

export interface ApiMaterialIssue {
  id: number
  job_card_bom_requirement_id: number
  component_item_id: number | null
  component_name: string | null
  store_location_id: number
  store_location_name: string | null
  batch_no: string | null
  heat_no: string | null
  issued_qty: number
  issue_date: string | null
  issued_by: number | null
  stock_movement_id: number | null
  created_at?: string | null
}

export interface MaterialIssueBatchLine {
  store_location_id: number
  batch_no?: string | null
  heat_no?: string | null
  serial_no?: string | null
  issued_qty: number
}

// store_location_id moved from a single request-level field to per batch
// line (backend change) — one call can now span multiple locations in a
// single atomic transaction instead of needing one call per location.
export interface CreateMaterialIssuePayload {
  component_item_id: number
  process_id?: number | null
  issue_date?: string | null
  batches: MaterialIssueBatchLine[]
}

export interface ApiProcessLog {
  id: number
  job_card_id: number
  process_id: number
  process_name: string | null
  previous_process_id: number | null
  performed_by_type: number
  processor_employee_id: number | null
  processor_employee_name: string | null
  processor_party_id: number | null
  processor_party_name: string | null
  operator_id: number
  operator_name: string | null
  shift_id: number
  shift_name: string | null
  log_date: string | null
  ok_qty: number
  rejected_qty: number
  bypassed_qty: number
  inbound_challan_item_id: number | null
  // Set when this log re-processes qty an approved Rework review sent back.
  inbound_rework_review_id: number | null
  is_rework: boolean
  weight_kg: number | null
  finished_weight_kg: number | null
  conversion_ratio: number | null
  production_seconds: number | null
  downtime_seconds: number | null
  remark: string | null
  created_at?: string | null
}

export interface ApiJobCardAcceptance {
  id: number
  movement_id: number
  accepted_qty: number
  short_qty: number
  accepted_at: string | null
  accepted_by: number | null
}

export interface ApiJobCardMovement {
  id: number
  job_card_id: number
  from_process_id: number
  from_process_name: string | null
  to_process_id: number
  to_process_name: string | null
  rejection_review_id: number | null
  is_rework: boolean
  moved_qty: number
  moved_at: string | null
  moved_by: number | null
  acceptances?: ApiJobCardAcceptance[]
}

export interface CreateMovementPayload {
  from_process_id: number
  /** Omitted when moving out of the last route step — ERP-BE then posts the qty
   *  into the job card's output store and writes the production receipt. */
  to_process_id?: number
  moved_qty: number
  moved_at?: string | null
  /** Keeps a rework redo in its own balance bucket instead of pooling with the
   *  first pass. ERP-BE validates the two separately end to end. */
  is_rework?: boolean
}

export interface AcceptMovementPayload {
  accepted_qty: number
  short_qty?: number
  accepted_at?: string | null
}

export interface CreateProcessLogPayload {
  process_id: number
  previous_process_id?: number | null
  performed_by_type: number
  processor_employee_id?: number | null
  processor_party_id?: number | null
  // Shop-floor concepts — the backend only requires these for in-house logs,
  // never for outsourced work done at a vendor's premises.
  operator_id?: number | null
  shift_id?: number | null
  log_date?: string | null
  ok_qty?: number
  rejected_qty?: number
  bypassed_qty?: number
  inbound_challan_item_id?: number | null
  inbound_rework_review_id?: number | null
  /** Set for any log against a Rework row. Citing inbound_rework_review_id
   *  implies it, but send it explicitly so later hops of the redo — which carry
   *  no review id — stay in the rework bucket. */
  is_rework?: boolean
  production_seconds?: number | null
  downtime_seconds?: number | null
  remark?: string | null
}

export interface ApiJobCardChallanRequest {
  id: number
  job_card_id: number
  /** ERP-BE ed84e61 — absent on a server not yet carrying it. */
  job_card_number?: string | null
  item_name?: string | null
  process_id: number
  process_name: string | null
  requested_qty: number
  dispatched_qty: number
  consumed_qty: number
  pending_qty: number
  status: number
  requested_by: number | null
  requested_by_name: string | null
  requested_at: string | null
  is_rework: boolean
}

export interface CreateChallanRequestPayload {
  process_id: number
  requested_qty: number
  is_rework?: boolean
}

export interface ApiJobCardChallanItem {
  id: number
  challan_id: number
  challan_request_id: number
  job_card_id: number
  /** ERP-BE 56d465d — absent on a server not yet carrying it. */
  job_card_number?: string | null
  item_name?: string | null
  /** Carried down from the challan request: this line was sent out to redo
   *  rejected qty, so the log that receives it back belongs in the rework
   *  bucket. ERP-BE does not infer it from the challan item — it has to be
   *  sent on the process log. */
  is_rework?: boolean
  process_id: number
  process_name: string | null
  dispatched_qty: number
  received_qty: number
  /** Qty the vendor sent back rejected; counts as "back" (ERP-BE 1ef8bc3). */
  rejected_qty?: number | string | null
  outstanding_qty: number
  weight?: number | string | null
  rate: number | string | null
  amount: number | string | null
}

export interface ApiJobCardChallan {
  id: number
  challan_number: string
  challan_date: string | null
  destination_party_id: number
  destination_party_name: string | null
  vehicle_no?: string | null
  transport_mode?: string | null
  status: number
  items?: ApiJobCardChallanItem[]
}

export interface CreateChallanItemInput {
  challan_request_id: number
  dispatched_qty: number
  weight?: number | null
  rate?: number | null
}

export interface CreateChallanPayload {
  challan_date?: string | null
  destination_party_id: number
  vehicle_no?: string | null
  transport_mode?: string | null
  items: CreateChallanItemInput[]
}

/** ERP-BE JobCardQtyRevisionResource — one ordered-qty change, newest first. */
export interface ApiJobCardQtyRevision {
  id: number
  job_card_id: number
  old_qty: number | string
  new_qty: number | string
  /** The line fields below only mean something when this is true; a null line there is "no sales order". */
  sales_order_changed?: boolean
  old_sales_order_line_id?: number | null
  old_sales_order_number?: string | null
  new_sales_order_line_id?: number | null
  new_sales_order_number?: string | null
  reason: string
  revised_by: number | null
  revised_at: string | null
  /** Only on the create response: set when job cards on the line now exceed its ordered qty. */
  warning?: string | null
}

export interface JobCardQtyRevisionPayload {
  new_qty: number
  /** Leave out to keep the link; null removes it. */
  sales_order_line_id?: number | null
  reason: string
}

export interface CreateJobCardPayload {
  job_card_date: string
  target_date: string
  party_id?: number | null
  item_id: number
  item_revision?: string | null
  sales_order_line_id?: number | null
  ordered_qty: number
  manufacturing_route?: number
  output_location_id: number
  remark?: string | null
  route?: JobCardRouteStepInput[]
}

export interface JobCardFilters {
  /** One status code, or several comma-joined (e.g. '0,1'). */
  status?: number | string
  item_id?: number
  party_id?: number
  from_date?: string
  to_date?: string
  /** Job card number or item name (ERP-BE JobCardRepository). */
  search?: string
}

// ---------- Rejections & Rejection Review ----------

export interface ApiRejection {
  id: number
  job_card_id: number
  job_card_number?: string | null
  /** The job card's date, item and party, sent with the rejection (ERP-BE 915e7f3). */
  job_card_date?: string | null
  ordered_qty?: number | string | null
  item_name?: string | null
  party_name?: string | null
  process_id: number
  process_name?: string | null
  process_log_id: number | null
  rejected_qty: number
  // Only present when the `reviews` relation is loaded (index/pending/byJobCard) —
  // absent on a bare single-resource response.
  pending_qty?: string | null
  reason_code: string | null
  review_status: number
  created_at: string | null
}

/** One job card's pending rejections, summed — GET /rejections/pending-by-job-card. */
export interface ApiPendingRejectionGroup {
  job_card_id: number
  job_card_number: string | null
  job_card_date: string | null
  ordered_qty: number | string | null
  item_name: string | null
  party_name: string | null
  process_names: string[]
  rejection_count: number
  total_rejected_qty: number
  total_pending_qty: number
}

export interface ApiRejectionReview {
  id: number
  rejection_id: number
  reviewed_qty: number
  decision: number
  reason_id: number
  reason?: string | null
  origin_type: number | null
  machine_id: number | null
  machine_name?: string | null
  vendor_id: number | null
  vendor_name?: string | null
  challan_item_id: number | null
  challan_number?: string | null
  rework_process_id: number | null
  rework_process_name?: string | null
  status: number
  reviewed_by: number | null
  approved_by: number | null
  approved_at: string | null
  remark: string | null
  created_at: string | null
}

export interface CreateRejectionReviewPayload {
  reviewed_qty: number
  decision: number
  reason_id: number
  origin_type?: number
  machine_id?: number
  vendor_id?: number
  challan_item_id?: number
  rework_process_id?: number
  remark?: string | null
}

export interface ApiRejectionReason {
  id: number
  type: number
  reason: string
  code: string | null
  status: number
  created_at: string | null
}

export interface RejectionReasonPayload {
  type: number
  reason: string
  code?: string | null
  status?: number
}

// ── Furnace Log Sheet ── one log per date + furnace, one item per heat
// (ERP-BE FurnaceLogResource / FurnaceLogItemResource). Decimals arrive as
// strings ("1.250") and times as "HH:mm:ss".

export interface ApiFurnaceLogItem {
  id: number
  furnace_log_id: number
  sr_no: number
  item_id: number | null
  item_name?: string | null
  heat_code: string | null
  melting_scrap_pct: string | null
  melting_foundry_return_pct: string | null
  melting_ms_kg?: string | null
  melting_c: string | null
  melting_si: string | null
  melting_mn: string | null
  furnace_temp: string | null
  ce_meter: string | null
  ce_c: string | null
  ce_si: string | null
  ce_h: string | null
  mould_box_nos: string | null
  remarks: string | null
  loading_time: string | null
  heating_time: string | null
  pouring_time: string | null
  sequence_no: number
  /** Every item the heat was poured into; item_id / heat_code / mould_box_nos above mirror the first. */
  lines?: ApiFurnaceHeatLine[]
}

/** ERP-BE FurnaceLogItemLineResource — one item a heat was poured into. */
export interface ApiFurnaceHeatLine {
  id: number
  item_id: number | null
  item_name?: string | null
  heat_code: string | null
  mould_box_nos: string | null
  sequence_no: number
}

export interface ApiFurnaceLog {
  id: number
  log_date: string
  supervisor_id: number | null
  supervisor_name?: string | null
  furnace_id: number
  furnace_name?: string | null
  grade_id: number | null
  grade_name?: string | null
  prepared_by: number | null
  prepared_by_name?: string | null
  reviewed_by: number | null
  reviewed_by_name?: string | null
  items?: ApiFurnaceLogItem[]
}

/** ERP-BE FurnaceLogService::getHeatCount — heats counted live from the
 *  furnace log rows; "since" runs from the machine's last completed maintenance. */
export interface ApiFurnaceHeatCount {
  furnace_id: number
  lifetime_total: number
  last_maintenance_completed_at: string | null
  heats_since_maintenance: number
}

/** ERP-BE FurnaceLogService::getPouringStatus — one row per in-progress job card
 *  for the item that still has regular qty waiting at its "Pouring" step. */
export interface ApiPouringStatus {
  job_card_id: number
  job_card_no: string
  total_qty: number
  poured_qty: number
  pending_qty: number
}

export type FurnaceLogItemPayload = Partial<
  Omit<ApiFurnaceLogItem, 'furnace_log_id' | 'item_name' | 'lines'>
> & {
  /** Replaces the heat's item rows on ERP-BE; blank rows are dropped there. */
  lines?: Pick<ApiFurnaceHeatLine, 'item_id' | 'heat_code' | 'mould_box_nos'>[]
}

export interface FurnaceLogPayload {
  log_date?: string
  furnace_id?: number
  supervisor_id?: number
  grade_id?: number
  prepared_by?: number
  reviewed_by?: number
  items?: FurnaceLogItemPayload[]
}

// ── Labour Cost Per Kg ── ERP-BE LabourCostResource. cost_per_kg is worked out
// on ERP-BE (total_salary ÷ total_casting), null when no casting was made.
export interface ApiLabourCost {
  id: number
  entry_date: string
  /** Month name, e.g. "April". */
  month: string
  year: number
  total_casting: string
  total_salary: string
  cost_per_kg: string | null
}

export interface LabourCostPayload {
  entry_date: string
  month: string
  year: number
  total_casting: number
  total_salary: number
}

// ── Item Costing ── ERP-BE ItemCostingResource; each row's costing is
// rate × use_material ÷ batch, totals recomputed on every save.
export interface ApiItemCostingItem {
  id: number
  costing_id: number
  material_name: string
  /** ERP-BE 6bd86c0; absent on a server not carrying it yet. */
  formula_type?: CostingFormulaType
  rate: string
  rate2?: string
  batch: string
  use_material: string
  costing: string
  sequence_no: number
}

/** How ERP-BE works out a costing row — see FORMULAS in useCosting. */
export type CostingFormulaType = 'standard' | 'manual' | 'scrap_burn' | 'runner' | 'casting_price'

export interface ApiItemCosting {
  id: number
  item_id: number
  item_name?: string | null
  item_code?: string | null
  batch: string
  casting_price: string
  total_cost: string
  /** total_cost − casting_price. */
  difference: string
  items?: ApiItemCostingItem[]
  updated_at: string | null
}

export interface ItemCostingPayload {
  item_id: number
  batch: number
  casting_price: number
  items: {
    id?: number
    material_name: string
    formula_type: CostingFormulaType
    rate: number
    rate2: number
    batch: number
    use_material: number
    sequence_no: number
  }[]
}
