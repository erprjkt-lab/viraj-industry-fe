import { useState } from 'react'
import type { ReactElement } from 'react'
import type { SelectProps } from 'antd'
import { loadMoreRender } from '@/components/ui/loadMoreRender'
import { useDebouncedValue } from './useDebouncedValue'
import { useLookupPaging } from './useLookupPaging'

/** Options every dropdown-feeding list hook accepts after (page, perPage). */
export interface LookupOptions {
  /** Server-side name/code filter (ERP-BE `?search=`). */
  search?: string
  enabled?: boolean
}

interface PagedList<T> {
  data?: T[]
  meta?: { total?: number }
  isLoading?: boolean
  isFetching?: boolean
}

/** What a dropdown spreads onto its Select (or FormField). */
export interface LookupSelectProps {
  popupRender?: (menu: ReactElement) => ReactElement
  onSearch: (text: string) => void
  onSelect: (value: unknown) => void
  onOpenChange: (open: boolean) => void
  labelRender: NonNullable<SelectProps['labelRender']>
}

/**
 * Saved id → name, taken from the record an edit form opens. A saved value can
 * sit past the rows the dropdown has loaded; without its name the Select would
 * show the raw id. The record already carries the name, so no request is made.
 */
export type SavedLabels = Record<string, string | null | undefined>

/** SavedLabels from [id, name] pairs; a blank id or name is skipped. */
export function savedLabels(
  pairs: ReadonlyArray<readonly [unknown, string | null | undefined]>,
): SavedLabels {
  return Object.fromEntries(
    pairs
      .filter(([id, name]) => id != null && id !== '' && !!name)
      .map(([id, name]) => [String(id), name]),
  )
}

/** SavedLabels for a record's item lines, labelled the way the item picker labels them. */
export function savedItemLabels(
  lines: ReadonlyArray<{
    itemId: unknown
    itemCode?: string | null
    itemName?: string | null
  }> = [],
): SavedLabels {
  return savedLabels(
    lines.map(line => [line.itemId, [line.itemCode, line.itemName].filter(Boolean).join(' — ')]),
  )
}

/** Shows a selected value's saved name when no loaded option matches it. */
export function savedLabelRender(saved: SavedLabels): LookupSelectProps['labelRender'] {
  return ({ label, value }) => label ?? saved[String(value)] ?? value
}

/** How long typing has to pause before the server is asked. */
const SEARCH_DEBOUNCE_MS = 300

/**
 * Runs a paged list hook the way a dropdown wants it: the first
 * LOOKUP_PAGE_SIZE rows, "Load more" to widen the page, and what the user types
 * sent to the server as `search` — so a record past the first page can be found
 * by name instead of only by paging to it.
 *
 * Whatever the user picks is remembered for the life of the form. A search
 * narrows the list and is cleared when the dropdown next opens; without that
 * memory the picked row would drop out of the reloaded list and the field would
 * show its raw id instead of its name.
 *
 * Spread `select` onto the Select. Its own `filterOption` stays: it narrows the
 * rows already on screen while the server answers, and keeps typing useful
 * against a backend that ignores `search`.
 *
 * Only for lists that feed a dropdown. A list used to look names up (a
 * location column, a job-card label) must keep loading every row, or anything
 * past the first page shows up blank.
 */
export function usePagedLookup<T extends { id: string | number }>(
  useList: (page: number, perPage: number, options: LookupOptions) => PagedList<T>,
  { saved = {}, ...options }: Omit<LookupOptions, 'search'> & { saved?: SavedLabels } = {},
) {
  const { perPage, loadMore, hasMore, reset } = useLookupPaging()
  const [term, setTerm] = useState('')
  const search = useDebouncedValue(term.trim(), SEARCH_DEBOUNCE_MS)
  const { data, meta, isLoading, isFetching } = useList(1, perPage, {
    ...options,
    search: search || undefined,
  })
  const [picked, setPicked] = useState<ReadonlyMap<string, T>>(new Map())

  const rows = data ?? []
  const listed = new Set(rows.map(row => String(row.id)))
  const remembered = [...picked.values()].filter(row => !listed.has(String(row.id)))

  const select: LookupSelectProps = {
    popupRender: loadMoreRender(hasMore(meta?.total), loadMore, isFetching),
    onSearch: text => {
      setTerm(text)
      reset()
    },
    onSelect: value => {
      const row = rows.find(candidate => String(candidate.id) === String(value))
      if (row) setPicked(previous => new Map(previous).set(String(row.id), row))
    },
    onOpenChange: open => {
      if (open && term) {
        setTerm('')
        reset()
      }
    },
    labelRender: savedLabelRender(saved),
  }

  return { data: [...rows, ...remembered], select, isLoading: isLoading ?? false }
}
