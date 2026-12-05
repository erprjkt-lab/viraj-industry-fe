import { apiRequest } from '@/api/client'
import type { ApiEnvelope, PaginatedEnvelope } from '@/types/api'
import type {
  ApiStockIssue,
  DirectIssuePayload,
  IssueAgainstRequisitionPayload,
  StockIssueFilters,
} from '@/types/api/inventory'

export function listStockIssuesForRequisition(
  requisitionId: number,
): Promise<ApiEnvelope<ApiStockIssue[]>> {
  return apiRequest(`/api/v1/stock-requisitions/${requisitionId}/issues`)
}

// One call posts one stock_issues row per line, all in the same transaction
// against the given requisition — the response is the array of rows created.
export function issueAgainstRequisition(
  requisitionId: number,
  payload: IssueAgainstRequisitionPayload,
): Promise<ApiEnvelope<ApiStockIssue[]>> {
  return apiRequest(`/api/v1/stock-requisitions/${requisitionId}/issues`, {
    method: 'POST',
    body: payload,
  })
}

// ERP-BE pages this list (15 rows when no per_page is sent).
export function listAllStockIssues(
  filters: StockIssueFilters = {},
): Promise<PaginatedEnvelope<ApiStockIssue>> {
  return apiRequest('/api/v1/stock-issues', { query: { per_page: 20, ...filters } })
}

export function createDirectStockIssue(
  payload: DirectIssuePayload,
): Promise<ApiEnvelope<ApiStockIssue[]>> {
  return apiRequest('/api/v1/stock-issues', { method: 'POST', body: payload })
}
