import { apiRequest } from '@/api/client'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type {
  ApiChecklistItem,
  ApiMaintenanceLog,
  ApiMaintenanceSchedule,
  StartMaintenanceLogPayload,
  CompleteChecklistItemPayload,
  CompleteMaintenanceLogPayload,
  MaintenanceSchedulePayload,
  ReportBreakdownPayload,
  UpdateMaintenanceLogPayload,
} from '@/types/api/maintenance'

export interface MaintenanceLogListParams {
  page?: number
  perPage?: number
  machineId?: string
  type?: number
  status?: number
  fromDate?: string
  toDate?: string
}

export function listMaintenanceLogs(
  params: MaintenanceLogListParams = {},
): Promise<PaginatedEnvelope<ApiMaintenanceLog>> {
  return apiRequest('/api/v1/maintenance-logs', {
    query: {
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      machine_id: params.machineId,
      type: params.type,
      status: params.status,
      from_date: params.fromDate,
      to_date: params.toDate,
    },
  })
}

type LogEnvelope = Promise<ApiEnvelope<ApiMaintenanceLog>>

export const reportBreakdown = (payload: ReportBreakdownPayload): LogEnvelope =>
  apiRequest('/api/v1/maintenance-logs', { method: 'POST', body: payload })

export const updateMaintenanceLog = (
  id: number,
  payload: UpdateMaintenanceLogPayload,
): LogEnvelope => apiRequest(`/api/v1/maintenance-logs/${id}`, { method: 'PUT', body: payload })

export const deleteMaintenanceLog = (id: number): Promise<void> =>
  apiRequest(`/api/v1/maintenance-logs/${id}`, { method: 'DELETE' })

export const startMaintenanceLog = (id: number, payload: StartMaintenanceLogPayload): LogEnvelope =>
  apiRequest(`/api/v1/maintenance-logs/${id}/start`, { method: 'POST', body: payload })

export const completeMaintenanceLog = (
  id: number,
  payload: CompleteMaintenanceLogPayload,
): LogEnvelope =>
  apiRequest(`/api/v1/maintenance-logs/${id}/complete`, { method: 'POST', body: payload })

export const approveMaintenanceLog = (id: number): LogEnvelope =>
  apiRequest(`/api/v1/maintenance-logs/${id}/approve`, { method: 'POST' })

export interface MaintenanceScheduleListParams {
  page?: number
  perPage?: number
  machineId?: string
  status?: number
}

export function listMaintenanceSchedules(
  params: MaintenanceScheduleListParams = {},
): Promise<PaginatedEnvelope<ApiMaintenanceSchedule>> {
  return apiRequest('/api/v1/maintenance-schedules', {
    query: {
      page: params.page ?? 1,
      per_page: params.perPage ?? 20,
      machine_id: params.machineId,
      status: params.status,
    },
  })
}

type ScheduleEnvelope = Promise<ApiEnvelope<ApiMaintenanceSchedule>>

export const createMaintenanceSchedule = (payload: MaintenanceSchedulePayload): ScheduleEnvelope =>
  apiRequest('/api/v1/maintenance-schedules', { method: 'POST', body: payload })

/** Upserts the items sent; items left out stay — remove them with deleteChecklistItem. */
export const updateMaintenanceSchedule = (
  id: number,
  payload: MaintenanceSchedulePayload,
): ScheduleEnvelope =>
  apiRequest(`/api/v1/maintenance-schedules/${id}`, { method: 'PUT', body: payload })

export const deleteMaintenanceSchedule = (id: number): Promise<void> =>
  apiRequest(`/api/v1/maintenance-schedules/${id}`, { method: 'DELETE' })

/** Every checklist item due today or earlier — not paged on ERP-BE. */
export const listDueChecklistItems = (
  machineId?: string,
): Promise<ApiEnvelope<ApiChecklistItem[]>> =>
  apiRequest('/api/v1/maintenance-checklist-items/due', { query: { machine_id: machineId } })

export const deleteChecklistItem = (id: number): Promise<void> =>
  apiRequest(`/api/v1/maintenance-checklist-items/${id}`, { method: 'DELETE' })

/** Logs a preventive maintenance entry and moves the item's next due date on. */
export const completeChecklistItem = (
  id: number,
  payload: CompleteChecklistItemPayload,
): LogEnvelope =>
  apiRequest(`/api/v1/maintenance-checklist-items/${id}/complete`, {
    method: 'POST',
    body: payload,
  })
