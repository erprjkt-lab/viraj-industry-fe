import { DatePicker } from 'antd'
import dayjs from 'dayjs'
import type { FC } from 'react'
import type { DateRangeParams } from '@/api/dateRange'

export interface DateRangeFilterProps {
  value: DateRangeParams
  onChange: (value: DateRangeParams) => void
}

/** "From – to" date filter for a document list. The dates go to ERP-BE as
 *  `from_date` / `to_date`, so they narrow every page, not just the one shown.
 *  Either end may be left open. */
export const DateRangeFilter: FC<DateRangeFilterProps> = ({ value, onChange }) => (
  <DatePicker.RangePicker
    allowEmpty={[true, true]}
    format="DD-MM-YYYY"
    placeholder={['From date', 'To date']}
    value={[
      value.fromDate ? dayjs(value.fromDate) : null,
      value.toDate ? dayjs(value.toDate) : null,
    ]}
    onChange={range =>
      onChange({
        fromDate: range?.[0]?.format('YYYY-MM-DD'),
        toDate: range?.[1]?.format('YYYY-MM-DD'),
      })
    }
    style={{ width: '100%' }}
  />
)

/** A stable key for a date window — used to send a list back to page 1. */
export const dateRangeKey = ({ fromDate, toDate }: DateRangeParams) =>
  `${fromDate ?? ''}~${toDate ?? ''}`
