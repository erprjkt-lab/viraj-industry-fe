/** GET/POST /api/v1/company-info — single-row settings record ERP-BE reads for
 *  the header and footer of every printed document. */
export interface ApiCompanyInfo {
  id: number | null
  name: string
  address_line1: string | null
  address_line2: string | null
  city: string | null
  state: string | null
  pincode: string | null
  gstin: string | null
  pan: string | null
  phone: string | null
  email: string | null
  website: string | null
  logo_path: string | null
  logo_url: string | null
  footer_image_path: string | null
  footer_image_url: string | null
  updated_by: number | null
  updated_at: string | null
}

/** Sent as multipart, so the two images are real Files. Leaving one out keeps
 *  whatever is already stored — ERP-BE only replaces an image it receives. */
export interface CompanyInfoPayload {
  name: string
  address_line1?: string | null
  address_line2?: string | null
  city?: string | null
  state?: string | null
  pincode?: string | null
  gstin?: string | null
  pan?: string | null
  phone?: string | null
  email?: string | null
  website?: string | null
  logo?: File | null
  footer_image?: File | null
}
