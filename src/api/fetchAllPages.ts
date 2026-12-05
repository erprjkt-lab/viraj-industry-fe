import type { PaginatedEnvelope } from '@/types/api'

/**
 * Walks every page of a paginated ERP-BE list and returns all rows.
 *
 * Only for data a screen must hold in full to be correct — a job card's logs
 * feed its progress figures, an attendance sheet needs the whole roster.
 * User-facing lists page on the server instead. Pages are fetched one after
 * another, not in parallel, so a long walk never trips the host's burst limit.
 */
export async function fetchAllPages<T>(
  fetchPage: (page: number) => Promise<PaginatedEnvelope<T>>,
): Promise<T[]> {
  const first = await fetchPage(1)
  const rows = [...first.data]
  const lastPage = first.meta?.last_page ?? 1
  for (let page = 2; page <= lastPage; page++) {
    rows.push(...(await fetchPage(page)).data)
  }
  return rows
}
