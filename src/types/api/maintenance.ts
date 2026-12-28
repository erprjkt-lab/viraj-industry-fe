// ERP-BE MaintenanceLogResource / MaintenanceScheduleResource / MaintenanceChecklistItemResource.

/** 1 = preventive (a checklist item done), 2 = breakdown. */
export type ApiMaintenanceLogType = 1 | 2
/** 0 open → 1 in progress → 2 completed → 3 approved (verified). */
export type ApiMaintenanceLogStatus = 0 | 1 | 2 | 3
export type ApiFrequencyUnit = 'days' | 'weeks' | 'months' | 'run_hours'

export interface ApiMaintenanceLog {
  id: number
  machine_id: number
  machine_name?: string | null
  checklist_item_id: number | null
  checklist_item_text?: string | null
  type: ApiMaintenanceLogType
  reported_at: string | null
  started_at: string | null
  completed_at: string | null
  downtime_minutes: number | null
  performed_by: number | null
  performed_by_name?: string | null
  description: string | null
  measured_value: string | null
  /** Furnace heats since the machine's previous finished maintenance, fixed when the log is created. */
  heat_count: number | null
  cost: string | null
  status: ApiMaintenanceLogStatus
  approved_by: number | null
  approved_by_name?: string | null
  approved_at: string | null
  created_at: string | null
}

export interface ReportBreakdownPayload {
  machine_id: number
  reported_at?: string
  performed_by?: number | null
  description: string
}

export interface UpdateMaintenanceLogPayload {
  description?: string
  performed_by?: number | null
  cost?: number | null
}

export interface StartMaintenanceLogPayload {
  started_at?: string
}

export interface CompleteMaintenanceLogPayload {
  /** Corrects the saved repair start; omit to keep it. */
  started_at?: string
  completed_at?: string
  cost?: number | null
}

export interface ApiChecklistItem {
  id: number
  schedule_id: number
  item_text: string
  frequency_value: number
  frequency_unit: ApiFrequencyUnit
  last_done_at: string | null
  next_due_at: string
  is_due: boolean
  sequence_no: number
  machine_id?: number
  machine_name?: string | null
}

export interface ApiMaintenanceSchedule {
  id: number
  machine_id: number
  machine_name?: string | null
  title: string
  assigned_to: number | null
  assignee_name?: string | null
  /** 1 active, 0 inactive. */
  status: 0 | 1
  items?: ApiChecklistItem[]
}

export interface MaintenanceSchedulePayload {
  machine_id: number
  title: string
  assigned_to: number | null
  status: 0 | 1
  items: {
    id?: number
    item_text: string
    frequency_value: number
    frequency_unit: ApiFrequencyUnit
    next_due_at: string
    sequence_no: number
  }[]
}

export interface CompleteChecklistItemPayload {
  completed_at?: string
  next_due_at?: string
  performed_by?: number | null
  description?: string | null
  measured_value?: string | null
}
