export type ApiPartyRole = 'customer' | 'supplier' | 'vendor'
export type ApiBusinessType = 'Individual' | 'Company'
export type ApiGstType =
  'Regular' | 'Composition' | 'Unregistered' | 'Consumer' | 'SEZ' | 'Overseas'
export type ApiBalanceType = 'Dr' | 'Cr'

export interface ApiParty {
  id: number
  party_code: string
  party_name: string
  business_type: ApiBusinessType | null
  role: ApiPartyRole
  contact_person: string | null
  mobile: string
  email: string | null
  website: string | null
  address: string | null
  // CustomerResource/SupplierResource/VendorResource all return these as
  // expanded relations on read, not flat ids — the write-side PartyPayload
  // below is the one that takes flat country_id/state_id.
  country: { id: number; name: string } | null
  state: { id: number; name: string } | null
  city: string | null
  pincode: string | null
  gst_number: string | null
  gst_type: ApiGstType | null
  pan_number: string | null
  tan_number: string | null
  aadhaar_number: string | null
  credit_limit: number | null
  credit_days: number | null
  opening_balance: number | null
  balance_type: ApiBalanceType | null
  payment_terms: string | null
  bank_name: string | null
  branch_name: string | null
  account_holder_name: string | null
  account_number: string | null
  ifsc_code: string | null
  upi_id: string | null
  service_category: string | null
  remarks: string | null
  status: number
  created_at: string | null
  updated_at: string | null
}

export interface PartyPayload {
  party_code?: string
  party_name?: string
  contact_person?: string
  mobile?: string
  email?: string
  website?: string
  address?: string
  country_id?: number | null
  state_id?: number | null
  city?: string
  pincode?: string
  gst_number?: string
  gst_type?: ApiGstType
  pan_number?: string
  credit_limit?: number
  credit_days?: number
  opening_balance?: number
  payment_terms?: string
  bank_name?: string
  account_number?: string
  ifsc_code?: string
  branch_name?: string
  account_holder_name?: string
  upi_id?: string
  service_category?: string
  remarks?: string
  status?: number
}

export interface CreatePartyPayload extends PartyPayload {
  party_name: string
  mobile: string
}

export type UpdatePartyPayload = PartyPayload

// Item-master/category/uom/material-grade endpoints (added in ERP-BE commit a5190aa)
// go through the shared ApiEnvelope/PaginatedEnvelope convention — see src/types/api.ts.
// Party master (customers/suppliers/vendors) uses the same convention too; see
// src/api/customers.ts et al.

export interface ApiUom {
  id: number
  name: string
  code: string
  status: number
}

export interface ApiItemCategory {
  id: number
  name: string
  code: string | null
  parent_id: number | null
  /** Sent by ERP-BE 913e6af onward. */
  parent_name?: string | null
  is_final: boolean
  status: number
  created_at?: string
}

export interface CreateItemCategoryPayload {
  name: string
  code?: string | null
  parent_id?: number | null
  is_final?: boolean
  status?: number
}

export type UpdateItemCategoryPayload = Partial<CreateItemCategoryPayload>

export interface ApiMaterialGrade {
  id: number
  material_grade: string
  material_type: string | null
  standard: string | null
  specification: string | null
  status: number
  created_at?: string
}

export interface CreateMaterialGradePayload {
  material_grade: string
  material_type?: string | null
  standard?: string | null
  specification?: string | null
  status?: number
}

export type UpdateMaterialGradePayload = Partial<CreateMaterialGradePayload>

// Tax master keyed by HSN code — GST/CGST/SGST/IGST/CESS percentages applied to
// items via their `hsn_code` string field (see ApiItemMaster below).
export interface ApiHsnCode {
  id: number
  hsn: string
  description: string | null
  gst_rate: number | null
  cgst_rate: number | null
  sgst_rate: number | null
  igst_rate: number | null
  cess_rate: number | null
  status: number
  created_at?: string
}

export interface CreateHsnCodePayload {
  hsn: string
  description?: string | null
  gst_rate?: number | null
  cgst_rate?: number | null
  sgst_rate?: number | null
  igst_rate?: number | null
  cess_rate?: number | null
  status?: number
}

export type UpdateHsnCodePayload = Partial<CreateHsnCodePayload>

// Backing table `item_master` is one shared table with an `item_type` discriminator
// (1=Finished Goods, 2=Raw Material, 3=Consumables, 4=Machine, 5=Gauge & Instrument,
// 6=Packing Material) — ItemResource always returns the full column union regardless
// of type, so this single interface covers all 6 `/api/v1/<plural>` endpoints.
export interface ApiItemMaster {
  id: number
  item_type: number
  item_code: string
  item_name: string
  category_id: number | null
  /** ERP-BE 56d465d — the *_name fields are absent on a server not yet carrying it. */
  category_name?: string | null
  brand: string | null
  uom_id: number | null
  uom_name?: string | null
  alternate_uom_id: number | null
  alternate_uom_name?: string | null
  hsn_code: string | null
  gst_percent: number | null
  description: string | null
  image: string | null
  price: number | null
  status: number
  batch_tracking: boolean
  heat_tracking: boolean
  serial_tracking: boolean
  created_at: string | null
  updated_at: string | null
  // Finished Good fields
  party_id: number | null
  /** Eager-loaded by ERP-BE's ItemRepository::findAll (`with('party')`). */
  party_name?: string | null
  customer_part_no: string | null
  drawing_no: string | null
  drawing_revision: string | null
  drawing_file: string | null
  material_grade: number | null
  material_grade_name?: string | null
  weight: number | null
  /** Absent from an ERP-BE without the column. */
  cavity?: number | null
  // Raw Material fields
  material_type: string | null
  shape: string | null
  diameter: number | null
  width: number | null
  thickness: number | null
  length: number | null
  density: number | null
  color: string | null
  // Machine fields
  machine_make: string | null
  model: string | null
  serial_number: string | null
  capacity: string | null
  power_rating: string | null
  installation_date: string | null
  purchase_date: string | null
  warranty_expiry: string | null
  amc_expiry: string | null
  maintenance_interval: string | null
  machine_location: string | null
  // Gauge & Instrument fields
  gauge_type: string | null
  instrument_range: string | null
  accuracy: string | null
  least_count: string | null
  calibration_frequency: string | null
  calibration_due_date: string | null
  certificate_number: string | null
  manufacturer: string | null
}

// One loose payload type reused for create/update across all 6 item endpoints —
// each backend controller validates its own subset, so over-including fields for
// a given type is harmless (the backend ignores columns it doesn't validate).
// `image` is deliberately omitted: item_master.image is a plain string(255) column
// with no real upload endpoint, so images stay local-only on the frontend for now.
export interface ItemMasterPayload {
  item_code?: string
  item_name?: string
  category_id?: number | null
  brand?: string
  uom_id?: number | null
  alternate_uom_id?: number | null
  hsn_code?: string
  gst_percent?: number
  description?: string
  price?: number
  status?: number
  batch_tracking?: boolean
  heat_tracking?: boolean
  serial_tracking?: boolean
  party_id?: number | null
  customer_part_no?: string
  drawing_no?: string
  drawing_revision?: string
  drawing_file?: string
  material_grade?: number | null
  weight?: number
  cavity?: number | null
  material_type?: string
  shape?: string
  diameter?: number
  width?: number
  thickness?: number
  length?: number
  density?: number
  color?: string
  machine_make?: string
  model?: string
  serial_number?: string
  capacity?: string
  power_rating?: string
  installation_date?: string
  purchase_date?: string
  warranty_expiry?: string
  amc_expiry?: string
  maintenance_interval?: string
  machine_location?: string
  gauge_type?: string
  instrument_range?: string
  accuracy?: string
  least_count?: string
  calibration_frequency?: string
  calibration_due_date?: string
  certificate_number?: string
  manufacturer?: string
}

// Self-referencing hierarchy — a top-level row (no parent) acts as a warehouse.
// location_type > 0 is system-generated and locked from edit/deactivate/delete.
export interface CreateLocationPayload {
  code: string
  name: string
  parent_location_id?: number | null
  // BE rejects anything but 0 here: location_type > 0 marks a system-generated
  // row, which only the backend may create.
  location_type?: 0
  is_active?: boolean
}

export type UpdateLocationPayload = Partial<
  Pick<CreateLocationPayload, 'code' | 'name' | 'parent_location_id'>
>

export interface ApiLocation {
  id: number
  code: string
  name: string
  parent_location_id: number | null
  /** Sent by ERP-BE 913e6af onward. */
  parent_name?: string | null
  location_type: number
  is_active: boolean
  created_at: string | null
  created_by: number | null
  updated_by: number | null
}

// Raw item_stocks rows returned by GET /stock/balance when location_id is
// omitted — not wrapped in an API Resource, decimal columns come back as strings.
export interface ApiItemStockBalance {
  id: number
  item_id: number
  location_id: number
  /** ERP-BE 56d465d — absent on a server not yet carrying it. */
  location_name?: string | null
  batch_no: string
  heat_no: string
  serial_no: string
  qty: number | string
  avg_rate: number | string | null
}

/** A Fixture or Die/Block row (ERP-BE `/fixtures`, `/dies-blocks`). `type` is
 *  Dies/Blocks only. `status` is 1 active, 0 inactive. */
export interface ApiToolingRecord {
  id: number
  code: string
  name: string
  type?: string | null
  description: string | null
  status: number | null
  created_at: string | null
  updated_at: string | null
}

export interface ToolingPayload {
  code?: string
  name?: string
  type?: string | null
  description?: string | null
  status?: number
}
