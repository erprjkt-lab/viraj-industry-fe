import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { listItems } from '@/api/items'
import { loadMoreRender } from '@/components/ui/loadMoreRender'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { LOOKUP_PAGE_SIZE, useLookupPaging } from '@/hooks/useLookupPaging'
import { savedLabelRender } from '@/hooks/usePagedLookup'
import type { LookupSelectProps, SavedLabels } from '@/hooks/usePagedLookup'

export interface ProcurementItemOption {
  id: string
  code: string
  name: string
  uomId: string | null
  uomName: string
  batchTracking: boolean
  heatTracking: boolean
  serialTracking: boolean
}

// Purchase modules must source items from the existing Item Master rather
// than a locally-duplicated list — combines the three item-master types
// (Finished Goods / Raw Materials / Consumables) into one flat pick list.
// `withNames` false drops `uomName` (and the uom/category/material-grade master
// fetches behind it) for callers that only label options with code and name.
// `enabled` false loads nothing at all — for a form whose item grid is not on
// screen yet (e.g. an enquiry built from requisitions, whose items come from
// the requisitions themselves).
/** Page size for a screen that uses the items to look a row's details up (its
 *  batch/heat/serial flags, its name) rather than to fill a dropdown. Rows on
 *  those screens arrive from another document, so a cap the user cannot widen
 *  with "Load more" would silently drop the flags of anything past it. */
export const ITEM_LOOKUP_PAGE_SIZE = 100

export function useProcurementItems(
  // Kept for callers' sake: ERP-BE now sends unit/category names with every
  // item, so there is nothing extra to fetch either way.
  _withNames = true,
  enabled = true,
  pageSize = LOOKUP_PAGE_SIZE,
  /** Saved item id → label from the record being edited; see SavedLabels. */
  saved: SavedLabels = {},
) {
  // One request across Finished Goods, Raw Materials and Consumables
  // (ERP-BE `GET /items?types=…`). `loadMore` widens it, and what the user types
  // goes to it as `search`. Search, paging and pick memory work exactly as in
  // usePagedLookup — see there for why the pick is remembered.
  const { perPage, loadMore, hasMore, reset } = useLookupPaging(pageSize)
  const [term, setTerm] = useState('')
  const search = useDebouncedValue(term.trim(), 300) || undefined
  const [picked, setPicked] = useState<ReadonlyMap<string, ProcurementItemOption>>(new Map())
  const query = useQuery({
    queryKey: ['procurementItems', perPage, search ?? ''],
    queryFn: () => listItems(['fg', 'rm', 'consumable'], 1, perPage, search),
    placeholderData: keepPreviousData,
    enabled,
  })

  const listed: ProcurementItemOption[] = (query.data?.data ?? []).map(item => ({
    id: String(item.id),
    code: item.item_code,
    name: item.item_name,
    uomId: item.uom_id ? String(item.uom_id) : null,
    uomName: item.uom_name ?? '',
    batchTracking: item.batch_tracking ?? false,
    heatTracking: item.heat_tracking ?? false,
    serialTracking: item.serial_tracking ?? false,
  }))

  const listedIds = new Set(listed.map(item => item.id))
  const data = [...listed, ...[...picked.values()].filter(item => !listedIds.has(item.id))]
  const anyMore = hasMore(query.data?.meta.total)

  /** Spread onto the item Select: server search, "Load more" and pick memory. */
  const select: LookupSelectProps = {
    popupRender: loadMoreRender(anyMore, loadMore, query.isFetching),
    onSearch: text => {
      setTerm(text)
      reset()
    },
    onSelect: value => {
      const item = listed.find(candidate => candidate.id === String(value))
      if (item) setPicked(previous => new Map(previous).set(item.id, item))
    },
    onOpenChange: open => {
      if (open && term) {
        setTerm('')
        reset()
      }
    },
    labelRender: savedLabelRender(saved),
  }

  return {
    data,
    select,
    isLoading: query.isLoading,
    loadMore,
    hasMore: anyMore,
  }
}
