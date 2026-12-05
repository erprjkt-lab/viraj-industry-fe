import type { LookupOptions } from '@/hooks/usePagedLookup'
import { useCustomers } from '@/modules/masters/hooks/useCustomers'

// Every sales service (and customer complaints) guards with `role = customer AND
// status = 1`, so an inactive customer is rejected server-side with a validation
// error. ERP-BE filters them out here (`status=1`), keeping them out of the
// pickers instead of surfacing that error after a whole document is filled in.
export function useSalesCustomers(page = 1, perPage = 100, options: LookupOptions = {}) {
  const {
    data = [],
    meta,
    isLoading,
    isFetching,
  } = useCustomers(page, perPage, {
    ...options,
    activeOnly: true,
  })

  return { data, meta, isLoading, isFetching }
}
