import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/api/furnaceLogs'
import type { ApiFurnaceLog } from '@/types/api/production'
import { saveHeat, timeGap, toFurnaceHeats } from './useFurnaceLogs'

vi.mock('@/api/furnaceLogs', () => ({
  listFurnaceLogs: vi.fn(),
  createFurnaceLog: vi.fn(),
  updateFurnaceLog: vi.fn(),
}))

const log = (items: { id: number; sr_no: number }[]): ApiFurnaceLog => ({
  id: 7,
  log_date: '2026-12-05',
  supervisor_id: 3,
  furnace_id: 2,
  grade_id: null,
  prepared_by: null,
  reviewed_by: null,
  items: items.map(i => ({
    ...i,
    furnace_log_id: 7,
    item_id: null,
    heat_code: 'H1',
    melting_scrap_pct: '1.250',
    melting_foundry_return_pct: null,
    melting_c: null,
    melting_si: null,
    melting_mn: null,
    furnace_temp: null,
    ce_meter: null,
    ce_c: null,
    ce_si: null,
    ce_h: null,
    mould_box_nos: null,
    remarks: null,
    loading_time: '09:30:00',
    heating_time: null,
    pouring_time: null,
    sequence_no: i.sr_no,
  })),
})

const input = { logDate: '2026-12-05', furnaceId: '2', heatCode: 'H9', meltingC: 3.4 }

describe('furnace heats', () => {
  beforeEach(() => vi.clearAllMocks())

  it('maps decimals to numbers and times to HH:mm', () => {
    const [heat] = toFurnaceHeats(log([{ id: 1, sr_no: 1 }]))
    expect(heat).toMatchObject({
      logId: '7',
      meltingScrapPct: 1.25,
      loadingTime: '09:30',
      supervisorId: '3',
    })
  })

  it('starts the day sheet when none exists', async () => {
    vi.mocked(api.listFurnaceLogs).mockResolvedValue({ data: [] } as never)
    await saveHeat(input)
    expect(api.createFurnaceLog).toHaveBeenCalledWith(
      expect.objectContaining({
        log_date: '2026-12-05',
        furnace_id: 2,
        items: [expect.objectContaining({ sr_no: 1, heat_code: 'H9', melting_c: '3.4' })],
      }),
    )
  })

  it('appends after the highest Sr. on an existing day sheet without wiping its header', async () => {
    vi.mocked(api.listFurnaceLogs).mockResolvedValue({
      data: [
        log([
          { id: 1, sr_no: 1 },
          { id: 2, sr_no: 4 },
        ]),
      ],
    } as never)
    await saveHeat(input)
    const [id, payload] = vi.mocked(api.updateFurnaceLog).mock.calls[0]
    expect(id).toBe(7)
    expect(payload).not.toHaveProperty('supervisor_id')
    expect(payload.items).toEqual([expect.objectContaining({ sr_no: 5, sequence_no: 5 })])
    expect(api.createFurnaceLog).not.toHaveBeenCalled()
  })

  it('edits a heat in place, keeping its Sr.', async () => {
    const [heat] = toFurnaceHeats(log([{ id: 1, sr_no: 3 }]))
    await saveHeat({ ...input, supervisorId: '5' }, heat)
    expect(api.listFurnaceLogs).not.toHaveBeenCalled()
    expect(api.updateFurnaceLog).toHaveBeenCalledWith(7, {
      supervisor_id: 5,
      items: [expect.objectContaining({ id: 1, sr_no: 3, heat_code: 'H9' })],
    })
  })
})

describe('heat item rows', () => {
  beforeEach(() => vi.clearAllMocks())

  it('sends every item row, drops blank ones, and mirrors the first', async () => {
    vi.mocked(api.listFurnaceLogs).mockResolvedValue({ data: [] } as never)
    await saveHeat({
      logDate: '2026-12-05',
      furnaceId: '2',
      lines: [
        { itemId: '11', heatCode: ' H-120 ', mouldBoxNos: '12, 13' },
        {},
        { itemId: '12', heatCode: 'H-121', mouldBoxNos: '15' },
      ],
    })
    const [payload] = vi.mocked(api.createFurnaceLog).mock.calls[0]
    expect(payload.items?.[0]).toMatchObject({
      lines: [
        { item_id: 11, heat_code: 'H-120', mould_box_nos: '12, 13' },
        { item_id: 12, heat_code: 'H-121', mould_box_nos: '15' },
      ],
      item_id: 11,
      heat_code: 'H-120',
      mould_box_nos: '12, 13',
    })
  })

  it('reads the item rows of a heat', () => {
    const sheet = log([{ id: 1, sr_no: 1 }])
    sheet.items![0].lines = [
      { id: 5, item_id: 11, item_name: 'Cap', heat_code: 'H1', mould_box_nos: '4', sequence_no: 1 },
      {
        id: 6,
        item_id: 12,
        item_name: 'Hook',
        heat_code: 'H2',
        mould_box_nos: null,
        sequence_no: 2,
      },
    ]
    const [heat] = toFurnaceHeats(sheet)
    expect(heat.lines).toEqual([
      { itemId: '11', itemName: 'Cap', heatCode: 'H1', mouldBoxNos: '4' },
      { itemId: '12', itemName: 'Hook', heatCode: 'H2', mouldBoxNos: undefined },
    ])
  })
})

describe('timeGap', () => {
  it('measures the time between two sheet readings', () => {
    expect(timeGap('04:00', '05:00')).toBe('1h 00m')
    expect(timeGap('10:15', '11:50')).toBe('1h 35m')
  })

  it('treats an earlier clock reading as the next day', () => {
    expect(timeGap('23:30', '00:45')).toBe('1h 15m')
  })

  it('is blank until both readings are in', () => {
    expect(timeGap('04:00', undefined)).toBeUndefined()
    expect(timeGap(undefined, '05:00')).toBeUndefined()
  })
})
