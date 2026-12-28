import dayjs from 'dayjs'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  approveMaintenanceLog,
  completeChecklistItem,
  completeMaintenanceLog,
  createMaintenanceSchedule,
  deleteChecklistItem,
  deleteMaintenanceLog,
  deleteMaintenanceSchedule,
  listDueChecklistItems,
  listMaintenanceLogs,
  listMaintenanceSchedules,
  reportBreakdown,
  startMaintenanceLog,
  updateMaintenanceLog,
  updateMaintenanceSchedule,
} from '@/api/maintenance'
import type { MaintenanceLogListParams, MaintenanceScheduleListParams } from '@/api/maintenance'
import type {
  ApiChecklistItem,
  ApiMaintenanceLog,
  ApiMaintenanceSchedule,
  CompleteChecklistItemPayload,
  CompleteMaintenanceLogPayload,
  MaintenanceSchedulePayload,
  ReportBreakdownPayload,
  StartMaintenanceLogPayload,
  UpdateMaintenanceLogPayload,
} from '@/types/api/maintenance'
import type {
  ChecklistItem,
  MaintenanceLog,
  MaintenanceLogStatus,
  MaintenanceSchedule,
} from '@/types/maintenance'

export const LOG_STATUSES: MaintenanceLogStatus[] = ['open', 'in_progress', 'completed', 'approved']

export /** The report's "Total Breakdown Hours": breakdown reported → maintenance done. */
function breakdownHours(log: Pick<MaintenanceLog, 'reportedAt' | 'completedAt'>) {
  if (!log.reportedAt || !log.completedAt) return undefined
  return dayjs(log.completedAt).diff(dayjs(log.reportedAt), 'minute') / 60
}

const opt = <T>(value: T | null | undefined) => value ?? undefined

export function toMaintenanceLog(api: ApiMaintenanceLog): MaintenanceLog {
  return {
    id: String(api.id),
    machineId: String(api.machine_id),
    machineName: opt(api.machine_name),
    checklistItemText: opt(api.checklist_item_text),
    type: api.type === 1 ? 'preventive' : 'breakdown',
    reportedAt: opt(api.reported_at),
    startedAt: opt(api.started_at),
    completedAt: opt(api.completed_at),
    downtimeMinutes: opt(api.downtime_minutes),
    performedBy: api.performed_by != null ? String(api.performed_by) : undefined,
    performedByName: opt(api.performed_by_name),
    description: opt(api.description),
    measuredValue: opt(api.measured_value),
    heatCount: opt(api.heat_count),
    cost: api.cost != null ? Number(api.cost) : undefined,
    status: LOG_STATUSES[api.status] ?? 'open',
    approvedByName: opt(api.approved_by_name),
    approvedAt: opt(api.approved_at),
  }
}

function toChecklistItem(api: ApiChecklistItem): ChecklistItem {
  return {
    id: String(api.id),
    scheduleId: String(api.schedule_id),
    itemText: api.item_text,
    frequencyValue: api.frequency_value,
    frequencyUnit: api.frequency_unit,
    lastDoneAt: opt(api.last_done_at),
    nextDueAt: api.next_due_at,
    isDue: api.is_due,
    sequenceNo: api.sequence_no,
    machineName: opt(api.machine_name),
  }
}

function toSchedule(api: ApiMaintenanceSchedule): MaintenanceSchedule {
  return {
    id: String(api.id),
    machineId: String(api.machine_id),
    machineName: opt(api.machine_name),
    title: api.title,
    assignedTo: api.assigned_to != null ? String(api.assigned_to) : undefined,
    assigneeName: opt(api.assignee_name),
    active: api.status === 1,
    items: (api.items ?? []).map(toChecklistItem).sort((a, b) => a.sequenceNo - b.sequenceNo),
  }
}

// Completing a checklist item writes a log and moves its due date, so one
// invalidation covers logs, schedules and the due list alike.
function useInvalidate() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['maintenance'] })
}

function useMaintenanceMutation<V>(fn: (vars: V) => Promise<unknown>) {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: fn, onSuccess: invalidate })
}

export function useMaintenanceLogs(params: MaintenanceLogListParams) {
  const query = useQuery({
    queryKey: ['maintenance', 'logs', params],
    queryFn: () => listMaintenanceLogs(params),
    placeholderData: keepPreviousData,
  })
  return {
    data: (query.data?.data ?? []).map(toMaintenanceLog),
    meta: query.data?.meta,
    isLoading: query.isLoading,
  }
}

export const useReportBreakdown = () =>
  useMaintenanceMutation((payload: ReportBreakdownPayload) => reportBreakdown(payload))

export const useUpdateMaintenanceLog = () =>
  useMaintenanceMutation(({ id, payload }: { id: string; payload: UpdateMaintenanceLogPayload }) =>
    updateMaintenanceLog(Number(id), payload),
  )

export const useStartMaintenanceLog = () =>
  useMaintenanceMutation(({ id, payload }: { id: string; payload: StartMaintenanceLogPayload }) =>
    startMaintenanceLog(Number(id), payload),
  )

export const useCompleteMaintenanceLog = () =>
  useMaintenanceMutation(
    ({ id, payload }: { id: string; payload: CompleteMaintenanceLogPayload }) =>
      completeMaintenanceLog(Number(id), payload),
  )

export const useApproveMaintenanceLog = () =>
  useMaintenanceMutation((id: string) => approveMaintenanceLog(Number(id)))

export const useDeleteMaintenanceLog = () =>
  useMaintenanceMutation((id: string) => deleteMaintenanceLog(Number(id)))

export function useMaintenanceSchedules(params: MaintenanceScheduleListParams) {
  const query = useQuery({
    queryKey: ['maintenance', 'schedules', params],
    queryFn: () => listMaintenanceSchedules(params),
    placeholderData: keepPreviousData,
  })
  return {
    data: (query.data?.data ?? []).map(toSchedule),
    meta: query.data?.meta,
    isLoading: query.isLoading,
  }
}

export function useDueChecklistItems(machineId?: string) {
  const query = useQuery({
    queryKey: ['maintenance', 'due', machineId ?? ''],
    queryFn: () => listDueChecklistItems(machineId),
  })
  return { data: (query.data?.data ?? []).map(toChecklistItem), isLoading: query.isLoading }
}

/**
 * Saves a schedule with its checklist. ERP-BE's update only upserts the items
 * sent, so items removed in the form are deleted one by one afterwards.
 */
export const useSaveMaintenanceSchedule = () =>
  useMaintenanceMutation(
    async ({
      id,
      payload,
      removedItemIds = [],
    }: {
      id?: string
      payload: MaintenanceSchedulePayload
      removedItemIds?: string[]
    }) => {
      if (!id) return createMaintenanceSchedule(payload)
      const saved = await updateMaintenanceSchedule(Number(id), payload)
      await Promise.all(removedItemIds.map(itemId => deleteChecklistItem(Number(itemId))))
      return saved
    },
  )

export const useDeleteMaintenanceSchedule = () =>
  useMaintenanceMutation((id: string) => deleteMaintenanceSchedule(Number(id)))

export const useCompleteChecklistItem = () =>
  useMaintenanceMutation(({ id, payload }: { id: string; payload: CompleteChecklistItemPayload }) =>
    completeChecklistItem(Number(id), payload),
  )
