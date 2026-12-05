import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getCompanyInfo, updateCompanyInfo } from '@/api/companyInfo'
import { resolveFileUrl } from '@/api/client'
import type { ApiCompanyInfo, CompanyInfoPayload } from '@/types/api/settings'
import type { CompanyInfo } from '@/types/settings'

function toCompanyInfo(api: ApiCompanyInfo): CompanyInfo {
  return {
    id: api.id != null ? String(api.id) : null,
    name: api.name ?? '',
    addressLine1: api.address_line1 ?? '',
    addressLine2: api.address_line2 ?? '',
    city: api.city ?? '',
    state: api.state ?? '',
    pincode: api.pincode ?? '',
    gstin: api.gstin ?? '',
    pan: api.pan ?? '',
    phone: api.phone ?? '',
    email: api.email ?? '',
    website: api.website ?? '',
    // ERP-BE builds these with asset(), which falls back to the request host
    // when APP_URL is unset there — anchor them to the API origin either way.
    logoUrl: resolveFileUrl(api.logo_url),
    footerImageUrl: resolveFileUrl(api.footer_image_url),
    updatedAt: api.updated_at ?? '',
  }
}

const COMPANY_INFO_KEY = ['company-info']

export function useCompanyInfo() {
  const query = useQuery({
    queryKey: COMPANY_INFO_KEY,
    queryFn: async () => toCompanyInfo((await getCompanyInfo()).data),
  })
  return { data: query.data, isLoading: query.isLoading }
}

export function useUpdateCompanyInfo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CompanyInfoPayload) => updateCompanyInfo(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: COMPANY_INFO_KEY }),
  })
}
