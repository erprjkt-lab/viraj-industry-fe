import { describe, expect, it } from 'vitest'
import type { ApiMaintenanceLog } from '@/types/api/maintenance'
import { breakdownHours, toMaintenanceLog } from './useMaintenance'

const api = (over: Partial<ApiMaintenanceLog>): ApiMaintenanceLog => ({
  id: 1,
  machine_id: 4,
  checklist_item_id: null,
  type: 2,
  reported_at: '2026-12-06T08:00:00.000000Z',
  started_at: null,
  completed_at: null,
  downtime_minutes: null,
  performed_by: null,
  description: 'Spindle jam',
  measured_value: null,
  heat_count: null,
  cost: '1500.00',
  status: 0,
  approved_by: null,
  approved_at: null,
  created_at: null,
  ...over,
})

describe('maintenance logs', () => {
  it('maps ERP-BE status and type codes', () => {
    expect(toMaintenanceLog(api({ status: 3, type: 1 }))).toMatchObject({
      status: 'approved',
      type: 'preventive',
      cost: 1500,
    })
    expect(toMaintenanceLog(api({ status: 1 })).status).toBe('in_progress')
  })

  it('keeps a heat count of 0 apart from a log with none saved', () => {
    expect(toMaintenanceLog(api({ heat_count: 12 })).heatCount).toBe(12)
    expect(toMaintenanceLog(api({ heat_count: 0 })).heatCount).toBe(0)
    expect(toMaintenanceLog(api({ heat_count: null })).heatCount).toBeUndefined()
  })

  it('counts breakdown hours from the breakdown, not from the repair start', () => {
    const log = toMaintenanceLog(
      api({ started_at: '2026-12-06T09:00:00Z', completed_at: '2026-12-06T10:30:00Z' }),
    )
    expect(breakdownHours(log)).toBe(2.5)
    expect(breakdownHours(toMaintenanceLog(api({})))).toBeUndefined()
  })
})
