/**
 * Where one page of a list made of two server-paged lists, back to back, comes
 * from: `firstTotal` rows of the first list, then the second list.
 *
 * Page `page` of `size` rows takes `fromFirst` rows from the first list (its own
 * page `page`, same size, so they line up) and `restCount` rows of the second
 * list starting at index `restStart`. Those can straddle two of the second
 * list's pages (`restPages`); concatenate them and slice from `skip`.
 */
export function mergedPage(page: number, size: number, firstTotal: number) {
  const offset = (page - 1) * size
  const fromFirst = Math.max(0, Math.min(size, firstTotal - offset))
  const restStart = Math.max(0, offset - firstTotal)
  const restCount = size - fromFirst
  const firstRestPage = Math.floor(restStart / size) + 1
  const lastRestPage = Math.floor((restStart + Math.max(restCount, 1) - 1) / size) + 1
  return {
    fromFirst,
    restCount,
    /** The second list's pages to fetch: one or two, always at least page 1 so its total is known. */
    restPages: restCount > 0 ? [firstRestPage, lastRestPage] : [1, 1],
    skip: restStart - (firstRestPage - 1) * size,
  }
}
