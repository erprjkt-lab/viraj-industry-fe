import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { App } from 'antd'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { JobCardForm } from './JobCardForm'

const { line } = vi.hoisted(() => ({
  line: (id: string, orderNumber: string, remainingQty: number) => ({
    id,
    orderNumber,
    partyName: 'Acme',
    qty: 200,
    remainingQty,
  }),
}))

const lookup = { data: [], select: {}, isLoading: false }
vi.mock('@/hooks/usePagePermission', () => ({ usePagePermission: () => ({ canWrite: true }) }))
vi.mock('@/hooks/usePagedLookup', () => ({
  usePagedLookup: () => lookup,
  savedLabelRender: () => undefined,
}))
vi.mock('@/modules/masters/hooks/useCustomers', () => ({ useCustomers: vi.fn() }))
vi.mock('@/modules/inventory/hooks/useLocations', () => ({ useLocations: vi.fn() }))
vi.mock('../hooks/useProcesses', () => ({ useProcesses: vi.fn() }))
vi.mock('../hooks/useItemProcessRoute', () => ({ useItemProcessRoute: () => lookup }))
vi.mock('../hooks/useJobCards', () => ({
  MANUFACTURING_ROUTE_CODE: {},
  useCreateJobCard: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))
vi.mock('@/modules/masters/hooks/useFinishedGoods', () => ({
  useFinishedGoods: () => ({
    data: [
      { id: '1', code: 'FG1', name: 'Gear' },
      { id: '2', code: 'FG2', name: 'Hook' },
    ],
  }),
}))
vi.mock('@/modules/sales/hooks/useSalesOrders', () => ({
  useSalesOrderItems: () => ({ data: [line('10', 'SO-1', 100), line('11', 'SO-2', 0)] }),
}))

const pick = async (label: string, option: RegExp) => {
  await waitFor(() => expect(screen.getByLabelText(label)).toBeEnabled())
  fireEvent.mouseDown(screen.getByLabelText(label))
  const matches = await screen.findAllByText(option)
  fireEvent.click(matches[matches.length - 1])
}

describe('JobCardForm sales order qty', () => {
  it('fills what is pending on the sales order, warns above it, and clears with the item', async () => {
    render(
      <MemoryRouter>
        <App>
          <JobCardForm />
        </App>
      </MemoryRouter>,
    )
    const qty = screen.getByLabelText('Ordered Qty')

    await pick('Item', /FG1/)
    await pick('Sales Order', /SO-1 · Acme \(Pending: 100 of 200\)/)
    await waitFor(() => expect(qty).toHaveValue('100'))
    expect(screen.getByText('100 of 200 pending on SO-1')).toBeInTheDocument()

    fireEvent.change(qty, { target: { value: '150' } })
    expect(await screen.findByText(/More than the 100 pending on SO-1/)).toBeInTheDocument()

    // Nothing left to make: no qty is suggested.
    await pick('Sales Order', /SO-2 · Acme \(Fully covered: 200\)/)
    await waitFor(() => expect(qty).toHaveValue(''))

    await pick('Sales Order', /SO-1 · Acme/)
    await waitFor(() => expect(qty).toHaveValue('100'))
    await pick('Item', /FG2/)
    await waitFor(() => expect(qty).toHaveValue(''))
    expect(screen.queryByText(/pending on SO-1/)).not.toBeInTheDocument()
  })
})
