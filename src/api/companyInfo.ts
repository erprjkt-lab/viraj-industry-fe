import { apiRequest } from './client'
import type { ApiCompanyInfo, CompanyInfoPayload } from '@/types/api/settings'
import type { ApiEnvelope } from '@/types/api'

export function getCompanyInfo(): Promise<ApiEnvelope<ApiCompanyInfo>> {
  return apiRequest('/api/v1/company-info')
}

// Multipart, not JSON: ERP-BE validates `logo` and `footer_image` with the
// `image` rule, so they have to arrive as real uploaded files. The endpoint is
// POST for both create and edit — it is one row, upserted.
export function updateCompanyInfo(
  payload: CompanyInfoPayload,
): Promise<ApiEnvelope<ApiCompanyInfo>> {
  const form = new FormData()
  for (const [key, value] of Object.entries(payload)) {
    // An omitted image means "keep the stored one", so never send an empty field.
    if (value === undefined || value === null) continue
    if (value instanceof File) form.append(key, value)
    else form.append(key, String(value))
  }
  return apiRequest('/api/v1/company-info', { method: 'POST', body: form })
}
