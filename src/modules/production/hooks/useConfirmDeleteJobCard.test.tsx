import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from 'antd'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiRequestError } from '@/api/client'
import { deleteJobCard } from '@/api/jobCards'
import type { JobCard } from '@/types/production'
import { isJobCardDeletable, useConfirmDeleteJobCard } from './useConfirmDeleteJobCard'

vi.mock('@/api/jobCards', () => ({ deleteJobCard: vi.fn() }))

const card = {
  id: '21',
  jobCardNumber: 'JC-0021',
  itemName: 'Bracket',
  orderedQty: 100,
  status: 'draft',
} as JobCard

const Harness = ({ onDeleted }: { onDeleted: () => void }) => {
  const confirmDelete = useConfirmDeleteJobCard(onDeleted)
  return <button onClick={() => confirmDelete(card)}>open</button>
}

const openAndConfirm = async (onDeleted: () => void) => {
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <App>
        <Harness onDeleted={onDeleted} />
      </App>
    </QueryClientProvider>,
  )
  await user.click(screen.getByText('open'))
  const confirmButton = await screen.findByRole('button', { name: 'Delete' })
  expect(deleteJobCard).not.toHaveBeenCalled()
  await user.click(confirmButton)
}

describe('useConfirmDeleteJobCard', () => {
  beforeEach(() => {
    vi.mocked(deleteJobCard).mockReset()
  })

  it('only offers delete on draft cards', () => {
    expect(isJobCardDeletable({ status: 'draft' })).toBe(true)
    for (const status of ['in_progress', 'on_hold', 'completed', 'closed'] as const) {
      expect(isJobCardDeletable({ status })).toBe(false)
    }
  })

  it('deletes only after confirming', async () => {
    vi.mocked(deleteJobCard).mockResolvedValue(undefined)
    const onDeleted = vi.fn()
    await openAndConfirm(onDeleted)
    await waitFor(() => expect(onDeleted).toHaveBeenCalled())
    expect(deleteJobCard).toHaveBeenCalledWith(21)
  })

  it('shows why ERP-BE refused', async () => {
    const reason = 'This job card has an outsource challan. Delete the challan first.'
    vi.mocked(deleteJobCard).mockRejectedValue(
      new ApiRequestError(reason, 422, { job_card_id: [reason] }),
    )
    const onDeleted = vi.fn()
    await openAndConfirm(onDeleted)
    expect(await screen.findByText(reason)).toBeInTheDocument()
    expect(onDeleted).not.toHaveBeenCalled()
  })
})
