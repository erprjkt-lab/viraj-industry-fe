import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { listUoms } from '@/api/uom'
import type { LookupOptions } from '@/hooks/usePagedLookup'

/** No-arg calls keep the single fetch the UOM dropdowns rely on. */
export function useUoms(page = 1, perPage = 200, { search, enabled = true }: LookupOptions = {}) {
  const { data, isLoading } = useQuery({
    queryKey: ['masters', 'uoms', page, perPage, search ?? ''],
    queryFn: () => listUoms(page, perPage, search),
    placeholderData: keepPreviousData,
    enabled,
  })
  return { data: data?.data ?? [], meta: data?.meta, isLoading }
}
