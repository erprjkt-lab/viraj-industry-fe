import { describe, expect, it } from 'vitest'
import { COSTING_TEMPLATE, isFixedRow, rowCosting } from './useCosting'

describe('item costing', () => {
  // Values computed by the "costing of pattern of pcs" sheet itself (batch 315).
  it('matches the sheet: rate × use material ÷ batch', () => {
    expect(rowCosting(165, 0.3, 315)).toBeCloseTo(0.157142857, 8) // Anoclean
    expect(rowCosting(17, 2, 315)).toBeCloseTo(0.107936508, 8) // Slag
    expect(rowCosting(5.75, 2.5, 300)).toBeCloseTo(0.047916667, 8) // Bentonite, own batch
    expect(rowCosting(24, 1.2, 300)).toBeCloseTo(0.096, 8) // Luster
    expect(rowCosting(28, undefined, 315)).toBe(0) // Carbon, nothing used
    expect(rowCosting(5, 1, 0)).toBe(0) // no batch — ERP-BE also returns 0
  })

  it('reads a flat ₹/kg row back as fixed', () => {
    expect(isFixedRow({ batch: 1, useMaterial: 1 })).toBe(true)
    expect(isFixedRow({ batch: 315, useMaterial: 1 })).toBe(false)
    expect(rowCosting(7.1, 1, 1)).toBe(7.1) // stored shape of a fixed row costs its rate
  })

  it('keeps every row of the sheet', () => {
    expect(COSTING_TEMPLATE).toHaveLength(18)
  })
})
