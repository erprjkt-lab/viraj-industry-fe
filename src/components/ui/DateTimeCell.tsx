import dayjs from 'dayjs'
import type { FC } from 'react'
import { DATE, formatDateTime, hasTimeOfDay } from '@/utils/date'

export interface DateTimeCellProps {
  value?: string | null
}

/** Table cell for a timestamp: `08-12-2026 | 22:17` on one line. A value
 *  without a real time renders exactly like formatDateTime. */
export const DateTimeCell: FC<DateTimeCellProps> = ({ value }) => {
  const parsed = dayjs(value)
  if (!value || !parsed.isValid() || !hasTimeOfDay(value)) return <>{formatDateTime(value)}</>

  return (
    <span style={{ whiteSpace: 'nowrap' }}>
      {parsed.format(DATE)} | {parsed.format('HH:mm')}
    </span>
  )
}
