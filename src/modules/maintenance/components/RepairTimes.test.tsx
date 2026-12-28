import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { App } from 'antd'
import dayjs from 'dayjs'
import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MaintenanceLog } from '@/types/maintenance'
import { CompleteLogModal } from './CompleteLogModal'
import { StartRepairModal } from './StartRepairModal'

const { start, complete } = vi.hoisted(() => ({
  start: vi.fn(async () => undefined),
  complete: vi.fn(async () => undefined),
}))
vi.mock('../hooks/useMaintenance', () => ({
  useStartMaintenanceLog: () => ({ mutateAsync: start, isPending: false }),
  useCompleteMaintenanceLog: () => ({ mutateAsync: complete, isPending: false }),
}))

const day = dayjs().subtract(1, 'day').startOf('day')
const at = (hour: number, minute = 0, second = 0) =>
  day.hour(hour).minute(minute).second(second).toISOString()

const log = (over: Partial<MaintenanceLog> = {}): MaintenanceLog => ({
  id: '4',
  machineId: '9',
  machineName: 'PILLAR DRILL',
  type: 'breakdown',
  reportedAt: at(9),
  status: 'open',
  ...over,
})

const show = (ui: ReactElement) => render(<App>{ui}</App>)
const type = (label: string, value: string) => {
  const input = screen.getByLabelText(label)
  fireEvent.mouseDown(input)
  fireEvent.change(input, { target: { value: dayjs(value).format('DD-MM-YYYY HH:mm') } })
  fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 })
}
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('repair times', () => {
  beforeEach(() => {
    start.mockClear()
    complete.mockClear()
  })

  it('starts the repair at the picked time', async () => {
    show(<StartRepairModal log={log()} onClose={vi.fn()} />)
    type('Repair Start Time', at(9, 30))
    click('Start Repair')
    await waitFor(() =>
      expect(start).toHaveBeenCalledWith({ id: '4', payload: { started_at: at(9, 30) } }),
    )
  })

  it('fills in the current time when the popup opens', () => {
    const now = dayjs()
    show(<StartRepairModal log={log()} onClose={vi.fn()} />)
    const shown = screen.getByLabelText<HTMLInputElement>('Repair Start Time').value
    expect([0, 1].map(m => now.add(m, 'minute').format('DD-MM-YYYY HH:mm'))).toContain(shown)
  })

  it('rejects a start before the breakdown or in the future', async () => {
    show(<StartRepairModal log={log()} onClose={vi.fn()} />)
    type('Repair Start Time', at(8))
    click('Start Repair')
    expect(await screen.findByText('Cannot be before the breakdown')).toBeInTheDocument()
    type('Repair Start Time', dayjs().add(1, 'day').toISOString())
    click('Start Repair')
    expect(await screen.findByText('Cannot be in the future')).toBeInTheDocument()
    expect(start).not.toHaveBeenCalled()
  })

  it('lets the start be corrected when marking done', async () => {
    show(
      <CompleteLogModal
        log={log({ status: 'in_progress', startedAt: at(14) })}
        onClose={vi.fn()}
      />,
    )
    type('Maintenance Done Time', at(11))
    click('Mark Done')
    expect(await screen.findByText('Cannot be before the repair started')).toBeInTheDocument()
    expect(complete).not.toHaveBeenCalled()

    type('Repair Start Time', at(9, 30))
    click('Mark Done')
    await waitFor(() =>
      expect(complete).toHaveBeenCalledWith({
        id: '4',
        payload: { started_at: at(9, 30), completed_at: at(11), cost: null },
      }),
    )
  })

  it('shows each log its own start time', async () => {
    const modal = (item?: MaintenanceLog) => (
      <App>
        <CompleteLogModal log={item} onClose={vi.fn()} />
      </App>
    )
    const { rerender } = render(modal(log({ status: 'in_progress', startedAt: at(10) })))
    type('Repair Start Time', at(9, 30))
    rerender(modal())
    rerender(modal(log({ id: '5', status: 'in_progress', startedAt: at(14) })))
    await waitFor(() =>
      expect(screen.getByLabelText('Repair Start Time')).toHaveValue(
        dayjs(at(14)).format('DD-MM-YYYY HH:mm'),
      ),
    )
  })

  it('accepts a done time in the same minute as the start', async () => {
    show(
      <CompleteLogModal
        log={log({ status: 'in_progress', startedAt: at(11, 38, 40) })}
        onClose={vi.fn()}
      />,
    )
    type('Maintenance Done Time', at(11, 38))
    click('Mark Done')
    await waitFor(() => expect(complete).toHaveBeenCalled())
  })
})
