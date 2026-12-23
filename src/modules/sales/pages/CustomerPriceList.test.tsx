import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { App } from 'antd'
import dayjs from 'dayjs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CustomerItemPrice } from '@/types/sales'
import { CustomerPriceList } from './CustomerPriceList'

const { save, list, latest } = vi.hoisted(() => ({
  save: vi.fn(async () => undefined),
  list: vi.fn(),
  latest: vi.fn(),
}))

const price = (over: Partial<CustomerItemPrice>): CustomerItemPrice => ({
  id: '1',
  partyId: '3',
  partyName: 'Shree Ram',
  itemId: '7',
  itemCode: 'FG1',
  itemName: 'Iron Plate',
  rate: 7,
  effectiveFrom: '2020-01-16',
  status: 'current',
  isLatest: true,
  ...over,
})

vi.mock('@/hooks/usePagePermission', () => ({
  usePagePermission: () => ({ canWrite: true, canModify: true, canDelete: true }),
}))
vi.mock('@/hooks/usePagedLookup', () => ({
  savedLabels: () => ({}),
  savedItemLabels: () => ({}),
  usePagedLookup: () => ({ data: [{ id: '3', name: 'Shree Ram' }], select: {} }),
}))
vi.mock('@/modules/procurement/hooks/useProcurementItems', () => ({
  useProcurementItems: () => ({ data: [{ id: '7', code: 'FG1', name: 'Iron Plate' }], select: {} }),
}))
vi.mock('../hooks/useCustomerItemPrices', () => ({
  useCustomerItemPrices: list,
  useLatestCustomerItemPrice: latest,
  useSaveCustomerItemPrice: () => ({ mutateAsync: save, isPending: false }),
  useDeleteCustomerItemPrice: () => ({ mutateAsync: vi.fn() }),
}))

const pick = async (label: string, option: string) => {
  fireEvent.mouseDown(screen.getByLabelText(label))
  const matches = await screen.findAllByText(option, { selector: '.ant-select-item *' })
  fireEvent.click(matches[matches.length - 1])
}

describe('CustomerPriceList', () => {
  beforeEach(() => {
    save.mockClear()
    list.mockReturnValue({
      data: [
        price({}),
        price({
          id: '2',
          rate: 5,
          effectiveFrom: '2020-01-01',
          effectiveTo: '2020-01-15',
          status: 'old',
          isLatest: false,
        }),
      ],
      meta: { total: 2 },
      isLoading: false,
    })
    latest.mockImplementation((partyId?: string, itemId?: string) =>
      partyId && itemId
        ? { data: price({}), isSuccess: true }
        : { data: undefined, isSuccess: false },
    )
  })

  it('shows old and current prices, and only the newest can be changed', () => {
    render(<CustomerPriceList />, { wrapper: App })
    const current = screen.getByText('₹7.00').closest('tr')!
    const old = screen.getByText('₹5.00').closest('tr')!
    expect(within(current).getByText('Current')).toBeInTheDocument()
    expect(within(old).getByText('Old')).toBeInTheDocument()
    expect(within(old).getByText('15-01-2020')).toBeInTheDocument()

    // Row actions float over the hovered row.
    const actions = () => document.querySelector('.erp-floating-row-action-popover')
    fireEvent.mouseEnter(current)
    expect(actions()).toBeInTheDocument()
    fireEvent.mouseEnter(old)
    expect(actions()).not.toBeInTheDocument()
  })

  it('filters by item and customer', async () => {
    render(<CustomerPriceList />, { wrapper: App })
    await pick('Filter by item', 'FG1 — Iron Plate')
    await pick('Filter by customer', 'Shree Ram')
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(
        expect.objectContaining({ itemId: '7', partyId: '3', page: 1 }),
      ),
    )
  })

  it('shows the current rate while adding and saves from today', async () => {
    render(<CustomerPriceList />, { wrapper: App })
    fireEvent.click(screen.getByRole('button', { name: /Add Price/ }))
    await screen.findByLabelText('Customer')
    await pick('Customer', 'Shree Ram')
    await pick('Item', 'FG1 — Iron Plate')
    expect(await screen.findByText('Current rate: ₹7 from 16-01-2020')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Rate (₹)'), { target: { value: '8' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save Price' }))
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith({
        id: undefined,
        payload: {
          party_id: 3,
          item_id: 7,
          rate: 8,
          effective_from: dayjs().format('YYYY-MM-DD'),
          remark: null,
        },
      }),
    )
  })
})
