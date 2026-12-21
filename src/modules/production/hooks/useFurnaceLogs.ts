import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createFurnaceLog,
  deleteFurnaceLogItem,
  getFurnaceHeatCount,
  getPouringStatus,
  listFurnaceLogs,
  updateFurnaceLog,
} from '@/api/furnaceLogs'
import type { FurnaceLogListParams } from '@/api/furnaceLogs'
import type {
  ApiFurnaceLog,
  FurnaceLogItemPayload,
  FurnaceLogPayload,
} from '@/types/api/production'
import type {
  FurnaceHeat,
  FurnaceHeatCount,
  FurnaceHeatReadings,
  FurnaceSheetHeader,
} from '@/types/production'

const num = (value: string | null) => (value == null ? undefined : Number(value))
const str = (value: number | string | null | undefined) =>
  value == null || value === '' ? undefined : String(value)
/** ERP-BE returns "HH:mm:ss" but validates input as "HH:mm". */
const hhmm = (value: string | null) => value?.slice(0, 5) || undefined

const minutesOf = (time: string) => {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

/**
 * Time taken between two HH:mm readings on the sheet, as "1h 05m". A later
 * reading earlier on the clock is taken as the next day (a heat running past
 * midnight). Blank when either reading is missing.
 */
// ponytail: assumes a gap under 24h — the sheet records times, not dates.
export function timeGap(from?: string, to?: string): string | undefined {
  if (!from || !to) return undefined
  const minutes = (minutesOf(to) - minutesOf(from) + 1440) % 1440
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`
}

export function toFurnaceHeats(log: ApiFurnaceLog): FurnaceHeat[] {
  return (log.items ?? []).map(item => ({
    id: String(item.id),
    logId: String(log.id),
    srNo: item.sr_no,
    sequenceNo: item.sequence_no,
    logDate: log.log_date,
    furnaceId: String(log.furnace_id),
    furnaceName: log.furnace_name ?? undefined,
    supervisorId: str(log.supervisor_id),
    supervisorName: log.supervisor_name ?? undefined,
    gradeId: str(log.grade_id),
    gradeName: log.grade_name ?? undefined,
    preparedBy: str(log.prepared_by),
    preparedByName: log.prepared_by_name ?? undefined,
    reviewedBy: str(log.reviewed_by),
    reviewedByName: log.reviewed_by_name ?? undefined,
    itemId: str(item.item_id),
    itemName: item.item_name ?? undefined,
    heatCode: item.heat_code ?? undefined,
    lines: (item.lines ?? []).map(line => ({
      itemId: str(line.item_id),
      itemName: line.item_name ?? undefined,
      heatCode: line.heat_code ?? undefined,
      mouldBoxNos: line.mould_box_nos ?? undefined,
    })),
    meltingScrapPct: num(item.melting_scrap_pct),
    meltingFoundryReturnPct: num(item.melting_foundry_return_pct),
    meltingMsKg: num(item.melting_ms_kg ?? null),
    meltingC: num(item.melting_c),
    meltingSi: num(item.melting_si),
    meltingMn: num(item.melting_mn),
    furnaceTemp: num(item.furnace_temp),
    ceMeter: num(item.ce_meter),
    ceC: num(item.ce_c),
    ceSi: num(item.ce_si),
    ceH: num(item.ce_h),
    mouldBoxNos: item.mould_box_nos ?? undefined,
    remarks: item.remarks ?? undefined,
    loadingTime: hhmm(item.loading_time),
    heatingTime: hhmm(item.heating_time),
    pouringTime: hhmm(item.pouring_time),
  }))
}

/** A heat's item rows; a caller that only set itemId / heatCode / mouldBoxNos gets that as one row. */
function heatLines(row: FurnaceHeatReadings) {
  const lines = row.lines ?? [
    { itemId: row.itemId, heatCode: row.heatCode, mouldBoxNos: row.mouldBoxNos },
  ]
  return lines
    .map(line => ({
      item_id: line.itemId ? Number(line.itemId) : null,
      heat_code: line.heatCode?.trim() || null,
      mould_box_nos: line.mouldBoxNos?.trim() || null,
    }))
    .filter(line => line.item_id != null || line.heat_code != null || line.mould_box_nos != null)
}

/** Every reading is sent, blank as null, so clearing a field on edit clears it on ERP-BE. */
function toItemPayload(row: FurnaceHeatReadings): FurnaceLogItemPayload {
  const lines = heatLines(row)
  return {
    lines,
    // ERP-BE mirrors the first row into these itself; sent too so the payload reads the same either way.
    item_id: lines[0]?.item_id ?? null,
    heat_code: lines[0]?.heat_code ?? null,
    melting_scrap_pct: row.meltingScrapPct != null ? String(row.meltingScrapPct) : null,
    melting_foundry_return_pct:
      row.meltingFoundryReturnPct != null ? String(row.meltingFoundryReturnPct) : null,
    melting_ms_kg: row.meltingMsKg != null ? String(row.meltingMsKg) : null,
    melting_c: row.meltingC != null ? String(row.meltingC) : null,
    melting_si: row.meltingSi != null ? String(row.meltingSi) : null,
    melting_mn: row.meltingMn != null ? String(row.meltingMn) : null,
    furnace_temp: row.furnaceTemp != null ? String(row.furnaceTemp) : null,
    ce_meter: row.ceMeter != null ? String(row.ceMeter) : null,
    ce_c: row.ceC != null ? String(row.ceC) : null,
    ce_si: row.ceSi != null ? String(row.ceSi) : null,
    ce_h: row.ceH != null ? String(row.ceH) : null,
    mould_box_nos: lines[0]?.mould_box_nos ?? null,
    remarks: row.remarks || null,
    loading_time: row.loadingTime || null,
    heating_time: row.heatingTime || null,
    pouring_time: row.pouringTime || null,
  }
}

/**
 * Header fields that were filled in. Blank ones are left out rather than sent as
 * null, so adding a heat to a day's sheet never wipes the supervisor/grade an
 * earlier heat already set on it.
 */
function toHeaderPayload(header: FurnaceSheetHeader): FurnaceLogPayload {
  const ids = {
    supervisor_id: header.supervisorId,
    grade_id: header.gradeId,
    prepared_by: header.preparedBy,
    reviewed_by: header.reviewedBy,
  }
  return Object.fromEntries(
    Object.entries(ids)
      .filter(([, id]) => !!id)
      .map(([key, id]) => [key, Number(id)]),
  )
}

export type FurnaceHeatInput = FurnaceSheetHeader & FurnaceHeatReadings

/**
 * ERP-BE keeps one log per date + furnace holding every heat of that day, while
 * this screen enters one heat at a time. A new heat joins that day's log when it
 * exists — numbered after the heats already on it — and starts the log when not.
 */
export async function saveHeat(input: FurnaceHeatInput, existing?: FurnaceHeat) {
  const header = toHeaderPayload(input)
  const row = toItemPayload(input)

  if (existing) {
    return updateFurnaceLog(Number(existing.logId), {
      ...header,
      items: [
        { ...row, id: Number(existing.id), sr_no: existing.srNo, sequence_no: existing.sequenceNo },
      ],
    })
  }

  // ponytail: find-then-create races if two people start the same day's sheet at
  // once (two logs for one date + furnace); a BE unique key / upsert fixes it.
  const { data: found } = await listFurnaceLogs({
    furnaceId: input.furnaceId,
    fromDate: input.logDate,
    toDate: input.logDate,
    perPage: 1,
  })
  const log = found[0]

  if (log) {
    const next = Math.max(0, ...(log.items ?? []).map(item => item.sr_no)) + 1
    return updateFurnaceLog(log.id, {
      ...header,
      items: [{ ...row, sr_no: next, sequence_no: next }],
    })
  }

  return createFurnaceLog({
    ...header,
    log_date: input.logDate,
    furnace_id: Number(input.furnaceId),
    items: [{ ...row, sr_no: 1, sequence_no: 1 }],
  })
}

/** Paged by sheet (date + furnace) on ERP-BE; each sheet's heats are flattened into rows. */
export function useFurnaceHeats(params: FurnaceLogListParams) {
  const query = useQuery({
    queryKey: ['furnace-logs', params],
    queryFn: () => listFurnaceLogs(params),
    placeholderData: keepPreviousData,
  })
  return {
    data: (query.data?.data ?? []).flatMap(toFurnaceHeats),
    meta: query.data?.meta,
    isLoading: query.isLoading,
  }
}

/** Heats one machine has run on the furnace log — lifetime, and since its last
 *  completed maintenance. Under ['furnace-logs'] so a heat save refreshes it. */
export function useFurnaceHeatCount(machineId: string | undefined) {
  return useQuery({
    queryKey: ['furnace-logs', 'heat-count', machineId],
    queryFn: () => getFurnaceHeatCount(machineId as string),
    enabled: !!machineId,
    select: ({ data }): FurnaceHeatCount => ({
      lifetimeTotal: data.lifetime_total,
      heatsSinceMaintenance: data.heats_since_maintenance,
      lastMaintenanceAt: data.last_maintenance_completed_at,
    }),
  })
}

export function useSaveFurnaceHeat() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ input, existing }: { input: FurnaceHeatInput; existing?: FurnaceHeat }) =>
      saveHeat(input, existing),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['furnace-logs'] }),
  })
}

export function useDeleteFurnaceHeat() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (heat: FurnaceHeat) => deleteFurnaceLogItem(Number(heat.logId), Number(heat.id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['furnace-logs'] }),
  })
}

/** Job cards for this item with qty still to pour — shown while logging a heat. */
export function usePouringStatus(itemId: string | undefined) {
  return useQuery({
    queryKey: ['furnace-logs', 'pouring-status', itemId],
    queryFn: () => getPouringStatus(itemId as string),
    enabled: !!itemId,
    select: ({ data }) =>
      data.map(row => ({
        jobCardId: String(row.job_card_id),
        jobCardNo: row.job_card_no,
        totalQty: Number(row.total_qty),
        pouredQty: Number(row.poured_qty),
        pendingQty: Number(row.pending_qty),
      })),
  })
}
