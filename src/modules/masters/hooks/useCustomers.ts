import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createCustomer,
  deleteCustomer,
  getCustomer,
  listCustomers,
  updateCustomer,
} from '@/api/customers'
import type { ApiGstType, ApiParty, CreatePartyPayload, PartyPayload } from '@/types/api/masters'
import type { Customer, GstType } from '@/types/masters'
import type { CustomerInput } from '../store/mastersStore'
import type { LookupOptions } from '@/hooks/usePagedLookup'

const GST_TYPE_TO_API: Record<GstType, ApiGstType> = {
  regular: 'Regular',
  composition: 'Composition',
  unregistered: 'Unregistered',
  sez: 'SEZ',
  consumer: 'Consumer',
}

const GST_TYPE_FROM_API: Partial<Record<ApiGstType, GstType>> = {
  Regular: 'regular',
  Composition: 'composition',
  Unregistered: 'unregistered',
  SEZ: 'sez',
  Consumer: 'consumer',
}

// BE `city` is a free-text column (no city_id foreign key), so cityId can't be
// resolved back to a world-master city on read — only the display name survives
// the round trip. country/state come back as expanded {id, name} objects already,
// so no separate country-list lookup is needed to show their names.
function toCustomer(api: ApiParty): Customer {
  return {
    id: String(api.id),
    code: api.party_code,
    name: api.party_name,
    status: api.status === 0 ? 'inactive' : 'active',
    contactPerson: api.contact_person ?? '',
    mobile: api.mobile,
    email: api.email ?? '',
    website: api.website ?? undefined,
    address: api.address ?? '',
    countryId: api.country ? String(api.country.id) : null,
    countryName: api.country?.name,
    stateId: api.state ? String(api.state.id) : null,
    stateName: api.state?.name,
    cityId: null,
    cityName: api.city ?? undefined,
    pincode: api.pincode ?? '',
    gstNumber: api.gst_number ?? undefined,
    panNumber: api.pan_number ?? undefined,
    gstType: api.gst_type ? (GST_TYPE_FROM_API[api.gst_type] ?? null) : null,
    creditLimit: api.credit_limit ?? 0,
    creditDays: api.credit_days ?? 0,
    openingBalance: api.opening_balance ?? 0,
    paymentTerms: api.payment_terms ?? null,
    bankName: api.bank_name ?? undefined,
    bankBranch: api.branch_name ?? undefined,
    accountHolder: api.account_holder_name ?? undefined,
    accountNumber: api.account_number ?? undefined,
    ifscCode: api.ifsc_code ?? undefined,
    upiId: api.upi_id ?? undefined,
    createdAt: api.created_at ?? '',
    updatedAt: api.updated_at ?? '',
  }
}

function buildPartyFields(input: Partial<CustomerInput>): PartyPayload {
  return {
    party_name: input.name,
    mobile: input.mobile,
    contact_person: input.contactPerson,
    email: input.email,
    website: input.website,
    address: input.address,
    country_id: input.countryId ? Number(input.countryId) : null,
    state_id: input.stateId ? Number(input.stateId) : null,
    city: input.cityName,
    pincode: input.pincode,
    gst_number: input.gstNumber,
    gst_type: input.gstType ? GST_TYPE_TO_API[input.gstType] : undefined,
    pan_number: input.panNumber,
    credit_limit: input.creditLimit,
    credit_days: input.creditDays,
    opening_balance: input.openingBalance,
    payment_terms: input.paymentTerms ?? undefined,
    bank_name: input.bankName,
    branch_name: input.bankBranch,
    account_holder_name: input.accountHolder,
    account_number: input.accountNumber,
    ifsc_code: input.ifscCode,
    upi_id: input.upiId,
    status: input.status === 'inactive' ? 0 : 1,
  }
}

function toCreatePayload(input: CustomerInput): CreatePartyPayload {
  return { ...buildPartyFields(input), party_name: input.name, mobile: input.mobile }
}

export function useCustomers(
  page = 1,
  perPage = 100,
  { search, enabled = true, activeOnly = false }: LookupOptions & { activeOnly?: boolean } = {},
) {
  const query = useQuery({
    queryKey: ['customers', page, perPage, search ?? '', activeOnly],
    queryFn: () => listCustomers(page, perPage, search, activeOnly),
    // Keeps the current page on screen while the next one loads.
    placeholderData: keepPreviousData,
    enabled,
  })

  const data = query.data?.data.map(toCustomer)

  return { ...query, data, meta: query.data?.meta, isLoading: query.isLoading }
}

export function useCustomer(id: string | undefined) {
  const query = useQuery({
    queryKey: ['customers', id],
    queryFn: async () => (await getCustomer(Number(id))).data,
    enabled: !!id,
  })

  const data = query.data ? toCustomer(query.data) : undefined

  return { ...query, data, isLoading: query.isLoading }
}

export function useCreateCustomer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: CustomerInput) => {
      return (await createCustomer(toCreatePayload(input))).data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['customers'] }),
  })
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Partial<CustomerInput> }) => {
      return await updateCustomer(Number(id), buildPartyFields(payload))
    },
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] })
      queryClient.invalidateQueries({ queryKey: ['customers', variables.id] })
    },
  })
}

export function useDeleteCustomer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteCustomer(Number(id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['customers'] }),
  })
}
