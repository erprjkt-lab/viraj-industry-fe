import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryWrapper } from '@/test-utils/queryWrapper'
import type { ApiDepartment, ApiDesignation } from '@/types/api/hr'

vi.mock('@/api/designations', () => ({
  listDesignations: vi.fn(),
  createDesignation: vi.fn(),
  updateDesignation: vi.fn(),
  deleteDesignation: vi.fn(),
}))
vi.mock('@/api/departments', () => ({
  listDepartments: vi.fn(),
  createDepartment: vi.fn(),
  updateDepartment: vi.fn(),
  deleteDepartment: vi.fn(),
}))

import { listDepartments } from '@/api/departments'
import {
  createDesignation,
  deleteDesignation,
  listDesignations,
  updateDesignation,
} from '@/api/designations'
import {
  useCreateDesignation,
  useDeleteDesignation,
  useDesignations,
  useUpdateDesignation,
} from './useDesignations'

const apiDept: ApiDepartment = {
  id: 1,
  name: 'Engineering',
  description: null,
  created_at: '2024-01-01T00:00:00.000Z',
  created_by: null,
  updated_by: null,
}

const apiDesignation: ApiDesignation = {
  id: 10,
  name: 'Senior Engineer',
  description: null,
  created_at: '2024-01-01T00:00:00.000Z',
  created_by: null,
  updated_by: null,
}

describe('useDesignations', () => {
  beforeEach(() => {
    vi.mocked(listDesignations).mockReset()
    vi.mocked(createDesignation).mockReset()
    vi.mocked(updateDesignation).mockReset()
    vi.mocked(deleteDesignation).mockReset()
    vi.mocked(listDepartments).mockReset()
  })

  it('takes the department from ERP-BE, with no department list fetched', async () => {
    vi.mocked(listDesignations).mockResolvedValue({
      status: 'success',
      message: 'ok',
      data: [{ ...apiDesignation, department_id: 1, department_name: apiDept.name }],
      meta: { current_page: 1, per_page: 100, total: 1, last_page: 1 },
    })

    const { result } = renderHook(() => useDesignations(), { wrapper: createQueryWrapper() })
    await waitFor(() => expect(result.current.data).toBeDefined())

    expect(result.current.data?.[0]).toMatchObject({
      id: '10',
      title: 'Senior Engineer',
      departmentId: '1',
      departmentName: 'Engineering',
    })
    expect(listDepartments).not.toHaveBeenCalled()
  })

  it('leaves departmentId null when the designation has no department', async () => {
    vi.mocked(listDesignations).mockResolvedValue({
      status: 'success',
      message: 'ok',
      data: [apiDesignation],
      meta: { current_page: 1, per_page: 100, total: 1, last_page: 1 },
    })

    const { result } = renderHook(() => useDesignations(), { wrapper: createQueryWrapper() })
    await waitFor(() => expect(result.current.data).toBeDefined())

    expect(result.current.data?.[0].departmentId).toBeNull()
    expect(result.current.data?.[0].departmentName).toBeUndefined()
  })

  it('useCreateDesignation sends the department to ERP-BE', async () => {
    vi.mocked(createDesignation).mockResolvedValue({
      status: 'success',
      message: 'ok',
      data: apiDesignation,
    })

    const { result } = renderHook(() => useCreateDesignation(), { wrapper: createQueryWrapper() })
    await act(async () => {
      await result.current.mutateAsync({ payload: { name: 'Senior Engineer' }, departmentId: '1' })
    })

    expect(createDesignation).toHaveBeenCalledWith({ name: 'Senior Engineer', department_id: 1 })
  })

  it('useUpdateDesignation sends the new department to ERP-BE', async () => {
    vi.mocked(updateDesignation).mockResolvedValue({
      status: 'success',
      message: 'ok',
      data: apiDesignation,
    })

    const { result } = renderHook(() => useUpdateDesignation(), { wrapper: createQueryWrapper() })
    await act(async () => {
      await result.current.mutateAsync({
        id: 10,
        payload: { name: 'Staff Engineer' },
        departmentId: '2',
      })
    })

    expect(updateDesignation).toHaveBeenCalledWith(10, { name: 'Staff Engineer', department_id: 2 })
  })

  it('useDeleteDesignation calls the API', async () => {
    vi.mocked(deleteDesignation).mockResolvedValue(undefined)

    const { result } = renderHook(() => useDeleteDesignation(), { wrapper: createQueryWrapper() })
    await act(async () => {
      await result.current.mutateAsync(10)
    })

    expect(deleteDesignation).toHaveBeenCalledWith(10)
  })
})
