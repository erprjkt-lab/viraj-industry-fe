export interface CompanyInfo {
  id: string | null
  name: string
  addressLine1: string
  addressLine2: string
  city: string
  state: string
  pincode: string
  gstin: string
  pan: string
  phone: string
  email: string
  website: string
  /** Absolute URL of the stored image, or undefined when none is set. */
  logoUrl?: string
  footerImageUrl?: string
  updatedAt: string
}
