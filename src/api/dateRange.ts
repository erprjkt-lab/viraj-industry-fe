/** A document list's date window, sent to ERP-BE as `from_date` / `to_date`. */
export interface DateRangeParams {
  fromDate?: string
  toDate?: string
}

export const dateRangeQuery = ({ fromDate, toDate }: DateRangeParams) => ({
  ...(fromDate ? { from_date: fromDate } : {}),
  ...(toDate ? { to_date: toDate } : {}),
})
