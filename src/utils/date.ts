import dayjs from 'dayjs'

export const DATE = 'DD-MM-YYYY'
const DATE_TIME = 'DD-MM-YYYY HH:mm'

/** Single display format for every date shown in the app.
 *
 *  ERP-BE sends document dates as plain `YYYY-MM-DD` (they are DATE columns, so
 *  there is no time to show) and real timestamps as full ISO. The time is
 *  appended only when the value carries one, so a column starts showing HH:mm
 *  by itself if its backing column ever becomes a datetime.
 */
export function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  const parsed = dayjs(value)
  if (!parsed.isValid()) return String(value)
  return parsed.format(hasTimeOfDay(value) ? DATE_TIME : DATE)
}

/** Whether a date string carries a real time. A column widened from DATE to
 *  DATETIME (process logs) leaves its old rows at exactly midnight — that is
 *  "no time recorded", not 00:00. */
export function hasTimeOfDay(value: string): boolean {
  return /\d{2}:\d{2}/.test(value) && !/[ T]00:00(:00)?$/.test(value)
}
