import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchAllPages } from '@/api/fetchAllPages'
import {
  createEmployee,
  deleteEmployee,
  getEmployee,
  listEmployees,
  updateEmployee,
} from '@/api/employees'
import type { EmployeeListFilters } from '@/api/employees'
import type { ApiEmployee, CreateEmployeePayload, UpdateEmployeePayload } from '@/types/api/hr'
import type { Department, Designation, Employee, EmploymentType, Gender, Shift } from '@/types/hr'
import { formatEmployeeCode } from '../utils/generateId'
import type { EmployeeExtra } from '../store/hrLocalStore'
import { useHRLocalStore } from '../store/hrLocalStore'
import { useDepartments } from './useDepartments'
import { useDesignations } from './useDesignations'
import { useShifts } from './useShifts'
import type { LookupOptions } from '@/hooks/usePagedLookup'

function composeEmployee(
  api: ApiEmployee,
  extra: EmployeeExtra | undefined,
  departmentsById: Map<string, Department>,
  designationsById: Map<string, Designation>,
  shiftsById: Map<string, Shift>,
): Employee {
  const e = extra ?? {}
  const departmentId = api.department_id ? String(api.department_id) : null
  const designationId = api.designation_id ? String(api.designation_id) : null
  const shiftId = api.shift_id ? String(api.shift_id) : null

  return {
    id: String(api.id),
    employeeId: api.employee_code ?? formatEmployeeCode(api.id),
    fullName: api.employee_name || api.name,
    email: api.email,
    username: api.username,
    phone: api.phone_number ?? '',
    gender: (api.gender as Gender | null) ?? undefined,
    dateOfBirth: api.date_of_birth ?? undefined,
    branch: api.branch || null,
    joinDate: api.joining_date ?? undefined,
    status: (api.status as Employee['status']) ?? 'active',
    employmentType: (api.employee_type as EmploymentType | null) ?? undefined,
    departmentId,
    department: departmentId ? departmentsById.get(departmentId) : undefined,
    designationId,
    designation: designationId ? designationsById.get(designationId) : undefined,
    shiftId,
    shift: shiftId ? shiftsById.get(shiftId) : undefined,
    // ERP-BE now sends the names inline; the lookup maps cover a server that
    // has not been redeployed with that change yet.
    departmentName:
      api.department_name ?? (departmentId ? departmentsById.get(departmentId)?.name : undefined),
    designationName:
      api.designation_name ??
      (designationId ? designationsById.get(designationId)?.title : undefined),
    shiftName: api.shift_name ?? (shiftId ? shiftsById.get(shiftId)?.name : undefined),
    role: api.role ?? api.roles?.[0],
    managerId: null,
    // Salary and work location are stored on ERP-BE now; a value typed into this
    // browser before that is shown only until the employee is saved again.
    salary: api.salary != null ? Number(api.salary) : e.salary,
    currency: e.currency ?? 'INR',
    location: api.work_location ?? e.location,
    createdAt: api.created_at ?? '',
    updatedAt: api.created_at ?? '',
  }
}

// ERP-BE sends department/designation/shift names with each employee; these
// lists are fetched only to fill them in from a server too old to send them.
function useLookups(enabled: boolean) {
  const departmentsQuery = useDepartments(1, 100, { enabled })
  const designationsQuery = useDesignations(1, 100, { enabled })
  const shiftsQuery = useShifts(1, 100, { enabled })

  return {
    departmentsById: new Map((departmentsQuery.data ?? []).map(d => [d.id, d])),
    designationsById: new Map((designationsQuery.data ?? []).map(d => [d.id, d])),
    shiftsById: new Map((shiftsQuery.data ?? []).map(s => [s.id, s])),
    isLoading: departmentsQuery.isLoading || designationsQuery.isLoading || shiftsQuery.isLoading,
  }
}

export function useEmployees(
  page = 1,
  perPage = 100,
  { search, enabled = true }: LookupOptions = {},
  /** Department / status, filtered on ERP-BE. */
  filters: EmployeeListFilters = {},
) {
  const employeeExtras = useHRLocalStore(state => state.employeeExtras)
  const query = useQuery({
    queryKey: ['employees', page, perPage, search ?? '', filters],
    queryFn: () => listEmployees(page, search, perPage, filters),
    placeholderData: previous => previous,
    enabled,
  })
  const {
    departmentsById,
    designationsById,
    shiftsById,
    isLoading: lookupsLoading,
  } = useLookups(!!query.data?.data.some(api => api.department_name === undefined))

  const data = query.data?.data.map(api =>
    composeEmployee(
      api,
      employeeExtras[String(api.id)],
      departmentsById,
      designationsById,
      shiftsById,
    ),
  )

  return {
    ...query,
    data,
    meta: query.data?.meta,
    isLoading: query.isLoading || lookupsLoading,
  }
}

/**
 * Every employee matching `filters`, all pages. For screens that must cover a
 * whole group at once — the attendance sheet marks every active employee of a
 * department; ERP-BE narrows by department and status.
 */
export function useAllEmployees(filters: EmployeeListFilters = {}) {
  const employeeExtras = useHRLocalStore(state => state.employeeExtras)
  const query = useQuery({
    queryKey: ['employees', 'all', filters],
    queryFn: () => fetchAllPages(page => listEmployees(page, undefined, 200, filters)),
  })
  const {
    departmentsById,
    designationsById,
    shiftsById,
    isLoading: lookupsLoading,
  } = useLookups(!!query.data?.some(api => api.department_name === undefined))
  const data = (query.data ?? []).map(api =>
    composeEmployee(
      api,
      employeeExtras[String(api.id)],
      departmentsById,
      designationsById,
      shiftsById,
    ),
  )
  return { data, isLoading: query.isLoading || lookupsLoading }
}

export function useEmployee(id: string | undefined) {
  const employeeExtras = useHRLocalStore(state => state.employeeExtras)
  const query = useQuery({
    queryKey: ['employees', id],
    queryFn: async () => (await getEmployee(Number(id))).data,
    enabled: !!id,
  })
  const {
    departmentsById,
    designationsById,
    shiftsById,
    isLoading: lookupsLoading,
  } = useLookups(!!query.data && query.data.department_name === undefined)

  const data =
    query.data && id
      ? composeEmployee(
          query.data,
          employeeExtras[id],
          departmentsById,
          designationsById,
          shiftsById,
        )
      : undefined

  return { ...query, data, isLoading: query.isLoading || lookupsLoading }
}

export function useCreateEmployee() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      payload,
      extra,
    }: {
      payload: CreateEmployeePayload
      extra: EmployeeExtra
    }) => {
      // `role` rides in the payload: ERP-BE stores it on the employee and has no
      // separate roles endpoint since its menu-driven RBAC change.
      return createEmployee({
        ...payload,
        salary: extra.salary ?? null,
        work_location: extra.location ?? null,
      })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['employees'] }),
  })
}

export function useUpdateEmployee() {
  const queryClient = useQueryClient()
  const removeEmployeeExtra = useHRLocalStore(state => state.removeEmployeeExtra)
  return useMutation({
    mutationFn: async ({
      id,
      payload,
      extra,
    }: {
      id: number
      payload: UpdateEmployeePayload
      extra: EmployeeExtra
    }) => {
      const result = await updateEmployee(id, {
        ...payload,
        salary: extra.salary ?? null,
        work_location: extra.location ?? null,
      })
      // Saved on ERP-BE now: drop the old browser copy so it can't shadow it.
      removeEmployeeExtra(String(id))
      return result
    },
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['employees'] })
      queryClient.invalidateQueries({ queryKey: ['employees', String(variables.id)] })
    },
  })
}

export function useDeleteEmployee() {
  const queryClient = useQueryClient()
  const removeEmployeeExtra = useHRLocalStore(state => state.removeEmployeeExtra)
  return useMutation({
    mutationFn: async (id: number) => {
      await deleteEmployee(id)
      removeEmployeeExtra(String(id))
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['employees'] }),
  })
}
