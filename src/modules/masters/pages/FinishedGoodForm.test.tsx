import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { App } from 'antd'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FinishedGoodForm } from './FinishedGoodForm'

const { update, record } = vi.hoisted(() => ({
  update: vi.fn(async () => undefined),
  record: { id: '7', name: 'Iron Plate', categoryId: '1', uomId: '1', status: 'active', cavity: 2 },
}))

vi.mock('@/hooks/usePagePermission', () => ({
  usePagePermission: () => ({ canWrite: true, canModify: true }),
}))
vi.mock('@/hooks/usePagedLookup', () => ({
  savedLabels: () => ({}),
  usePagedLookup: () => ({ data: [], select: {} }),
}))
vi.mock('../hooks/useHsnGstAutofill', () => ({
  useHsnGstAutofill: () => ({ hsnCodeOptions: [], hsnSelect: {}, onValuesChange: vi.fn() }),
}))
vi.mock('../hooks/useFinishedGoods', () => ({
  useFinishedGood: () => ({ data: record }),
  useCreateFinishedGood: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateFinishedGood: () => ({ mutateAsync: update, isPending: false }),
}))

const openEdit = async () => {
  render(
    <MemoryRouter initialEntries={['/fg/7']}>
      <App>
        <Routes>
          <Route path="/fg/:id" element={<FinishedGoodForm />} />
          <Route path="*" element={null} />
        </Routes>
      </App>
    </MemoryRouter>,
  )
  const cavity = screen.getByLabelText('Cavity')
  await waitFor(() => expect(cavity).toHaveValue('2'))
  return cavity
}
const save = () => fireEvent.click(screen.getByRole('button', { name: /Update Finished Good/ }))
const type = (field: HTMLElement, value: string) => {
  fireEvent.change(field, { target: { value } })
  fireEvent.blur(field)
}

describe('FinishedGoodForm cavity', () => {
  beforeEach(() => {
    update.mockClear()
  })

  it('refuses anything but a whole number', async () => {
    type(await openEdit(), '1.5')
    save()
    expect(await screen.findByText('Enter a whole number, 1 or more')).toBeInTheDocument()
    expect(update).not.toHaveBeenCalled()
  })

  it('is optional: saves when emptied', async () => {
    type(await openEdit(), '')
    save()
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({
        id: '7',
        payload: expect.objectContaining({ cavity: null }),
      }),
    )
  })
})
