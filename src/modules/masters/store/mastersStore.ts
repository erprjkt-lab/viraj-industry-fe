import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Status } from '@/types'
import type {
  Consumable,
  Customer,
  FinishedGood,
  GaugeInstrument,
  Machine,
  PackingMaterial,
  RawMaterial,
  Supplier,
  Vendor,
} from '@/types/masters'
export interface MasterListFilters {
  search: string
  status: Status | null
}

const DEFAULT_FILTERS: MasterListFilters = { search: '', status: null }

export type CustomerInput = Omit<Customer, 'id' | 'code' | 'createdAt' | 'updatedAt'>
export type SupplierInput = Omit<Supplier, 'id' | 'code' | 'createdAt' | 'updatedAt'>
export type VendorInput = Omit<Vendor, 'id' | 'code' | 'createdAt' | 'updatedAt'>

export type FinishedGoodInput = Omit<FinishedGood, 'id' | 'code' | 'createdAt' | 'updatedAt'>
export type RawMaterialInput = Omit<RawMaterial, 'id' | 'code' | 'createdAt' | 'updatedAt'>
export type ConsumableInput = Omit<Consumable, 'id' | 'code' | 'createdAt' | 'updatedAt'>
export type MachineInput = Omit<Machine, 'id' | 'code' | 'createdAt' | 'updatedAt'>
export type GaugeInstrumentInput = Omit<GaugeInstrument, 'id' | 'code' | 'createdAt' | 'updatedAt'>
export type PackingMaterialInput = Omit<PackingMaterial, 'id' | 'code' | 'createdAt' | 'updatedAt'>

interface MastersState {
  customerFilters: MasterListFilters
  setCustomerFilter: (key: 'search' | 'status', value: string | null) => void
  resetCustomerFilters: () => void

  supplierFilters: MasterListFilters
  setSupplierFilter: (key: 'search' | 'status', value: string | null) => void
  resetSupplierFilters: () => void

  vendorFilters: MasterListFilters
  setVendorFilter: (key: 'search' | 'status', value: string | null) => void
  resetVendorFilters: () => void

  finishedGoodFilters: MasterListFilters
  setFinishedGoodFilter: (key: 'search' | 'status', value: string | null) => void
  resetFinishedGoodFilters: () => void

  rawMaterialFilters: MasterListFilters
  setRawMaterialFilter: (key: 'search' | 'status', value: string | null) => void
  resetRawMaterialFilters: () => void
}

// Only list-filter UI state lives here; every master's records come from ERP-BE.
export const useMastersStore = create<MastersState>()(
  persist(
    set => {
      return {
        customerFilters: { ...DEFAULT_FILTERS },
        setCustomerFilter: (key, value) =>
          set(s => ({ customerFilters: { ...s.customerFilters, [key]: value } })),
        resetCustomerFilters: () => set({ customerFilters: { ...DEFAULT_FILTERS } }),

        supplierFilters: { ...DEFAULT_FILTERS },
        setSupplierFilter: (key, value) =>
          set(s => ({ supplierFilters: { ...s.supplierFilters, [key]: value } })),
        resetSupplierFilters: () => set({ supplierFilters: { ...DEFAULT_FILTERS } }),

        vendorFilters: { ...DEFAULT_FILTERS },
        setVendorFilter: (key, value) =>
          set(s => ({ vendorFilters: { ...s.vendorFilters, [key]: value } })),
        resetVendorFilters: () => set({ vendorFilters: { ...DEFAULT_FILTERS } }),

        finishedGoodFilters: { ...DEFAULT_FILTERS },
        setFinishedGoodFilter: (key, value) =>
          set(s => ({ finishedGoodFilters: { ...s.finishedGoodFilters, [key]: value } })),
        resetFinishedGoodFilters: () => set({ finishedGoodFilters: { ...DEFAULT_FILTERS } }),

        rawMaterialFilters: { ...DEFAULT_FILTERS },
        setRawMaterialFilter: (key, value) =>
          set(s => ({ rawMaterialFilters: { ...s.rawMaterialFilters, [key]: value } })),
        resetRawMaterialFilters: () => set({ rawMaterialFilters: { ...DEFAULT_FILTERS } }),
      } satisfies MastersState
    },
    {
      name: 'erp-masters',
      // v5 drops the browser-only Fixture / Die-Block records: those masters
      // now live on ERP-BE.
      version: 5,
      migrate: persisted => {
        const rest = { ...((persisted ?? {}) as Record<string, unknown>) }
        delete rest.fixtures
        delete rest.dieBlocks
        return rest as unknown as MastersState
      },
    },
  ),
)
