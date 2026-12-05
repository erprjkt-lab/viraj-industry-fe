import { useState } from 'react'

/** Page state for a list whose rows come back one page at a time from ERP-BE.
 *
 * `resetKey` is whatever narrows the list on the server (search text, status…):
 * when it changes the list jumps back to page 1, since page 4 of the old result
 * may not exist in the new one.
 *
 * A list whose endpoint has no `search` on ERP-BE yet still matches text against
 * the rows it holds; those pass a large page size so that match stays as wide as
 * it can be until the endpoint accepts a search term.
 */
export function useServerPagination(defaultPageSize = 20, resetKey = '') {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(defaultPageSize)
  const [lastKey, setLastKey] = useState(resetKey)

  // Adjusting state while rendering (React's documented pattern for "reset when
  // a value changes") rather than an effect, so the stale page is never fetched.
  if (lastKey !== resetKey) {
    setLastKey(resetKey)
    setPage(1)
  }

  return {
    page,
    pageSize,
    setPage,
    /** Spread onto DataTable's `pagination`, passing the envelope's meta.total. */
    paginationProps: (total: number | undefined) => ({
      current: page,
      pageSize,
      total: total ?? 0,
      pageSizeOptions: [20, 50, 100, 200],
      onChange: (nextPage: number, nextPageSize: number) => {
        setPage(nextPage)
        setPageSize(nextPageSize)
      },
    }),
  }
}
