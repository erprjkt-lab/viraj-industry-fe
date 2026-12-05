import { useState } from 'react'
import { loadMoreRender } from '@/components/ui/loadMoreRender'
import { useDebouncedValue } from './useDebouncedValue'
import { LOOKUP_PAGE_SIZE, useLookupPaging } from './useLookupPaging'
import { savedLabelRender } from './usePagedLookup'
import type { LookupSelectProps, SavedLabels } from './usePagedLookup'

interface LookupOption {
  label: string
  value: string
}

/**
 * Search and "Load more" state for a dropdown whose rows come from a list hook
 * the caller runs itself — for pickers narrowed by more than usePagedLookup
 * passes through (a supplier, an item, a status).
 *
 *   const lookup = useSearchLookup()
 *   const { data, meta, isFetching } = useRows({ ...filters, perPage: lookup.perPage, search: lookup.search })
 *   <Select {...lookup.select(options, meta?.total, isFetching)} options={options} />
 *
 * Picked labels are remembered, as in usePagedLookup, so a choice that drops out
 * of a later search still shows its name rather than its raw id.
 */
export function useSearchLookup(saved: SavedLabels = {}, pageSize = LOOKUP_PAGE_SIZE) {
  const { perPage, loadMore, hasMore, reset } = useLookupPaging(pageSize)
  const [term, setTerm] = useState('')
  const search = useDebouncedValue(term.trim(), 300) || undefined
  const [picked, setPicked] = useState<SavedLabels>({})

  const select = (
    options: LookupOption[],
    total?: number,
    fetching = false,
  ): LookupSelectProps => ({
    popupRender: loadMoreRender(hasMore(total), loadMore, fetching),
    onSearch: text => {
      setTerm(text)
      reset()
    },
    onSelect: value => {
      const option = options.find(candidate => candidate.value === String(value))
      if (option) setPicked(previous => ({ ...previous, [option.value]: option.label }))
    },
    onOpenChange: open => {
      if (open && term) {
        setTerm('')
        reset()
      }
    },
    labelRender: savedLabelRender({ ...saved, ...picked }),
  })

  return { perPage, search, select }
}
