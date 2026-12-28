import type { ApiFrequencyUnit } from '@/types/api/maintenance'

export type MaintenanceLogType = 'preventive' | 'breakdown'
/** `approved` is the Breakdown Maintenance Report's "Verification Status". */
export type MaintenanceLogStatus = 'open' | 'in_progress' | 'completed' | 'approved'
export type FrequencyUnit = ApiFrequencyUnit

export interface MaintenanceLog {
  id: string
  machineId: string
  machineName?: string
  checklistItemText?: string
  type: MaintenanceLogType
  reportedAt?: string
  startedAt?: string
  completedAt?: string
  /** Repair time on ERP-BE: started → completed. */
  downtimeMinutes?: number
  performedBy?: string
  performedByName?: string
  description?: string
  measuredValue?: string
  /** Furnace heats run between the previous finished maintenance and this one. */
  heatCount?: number
  cost?: number
  status: MaintenanceLogStatus
  approvedByName?: string
  approvedAt?: string
}

export interface ChecklistItem {
  id: string
  scheduleId: string
  itemText: string
  frequencyValue: number
  frequencyUnit: FrequencyUnit
  lastDoneAt?: string
  nextDueAt: string
  isDue: boolean
  sequenceNo: number
  machineName?: string
}

export interface MaintenanceSchedule {
  id: string
  machineId: string
  machineName?: string
  title: string
  assignedTo?: string
  assigneeName?: string
  active: boolean
  items: ChecklistItem[]
}
