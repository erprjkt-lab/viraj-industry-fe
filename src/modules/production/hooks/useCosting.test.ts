import { describe, expect, it } from 'vitest'
import { COSTING_TEMPLATE, formulaOf, rowCosting } from './useCosting'

describe('item costing', () => {
  // Values computed by the "costing of pattern of pcs" sheet itself (batch 315).
  it('standard: rate × use material ÷ batch', () => {
    expect(rowCosting({ rate: 165, useMaterial: 0.3, batch: 315 })).toBeCloseTo(0.157142857, 8)
    expect(rowCosting({ rate: 17, useMaterial: 2, batch: 315 })).toBeCloseTo(0.107936508, 8)
    expect(rowCosting({ rate: 5.75, useMaterial: 2.5, batch: 300 })).toBeCloseTo(0.047916667, 8)
    expect(rowCosting({ rate: 28, batch: 315 })).toBe(0) // nothing used
    expect(rowCosting({ rate: 5, useMaterial: 1, batch: 0 })).toBe(0) // no batch, as ERP-BE
  })

  // Mirrors ERP-BE ItemCostingService::calculateRowCosting.
  it('special formulas', () => {
    expect(rowCosting({ formulaType: 'manual', rate: 7.1, useMaterial: 9, batch: 3 })).toBe(7.1)
    expect(
      rowCosting({
        formulaType: 'scrap_burn',
        rate: 40,
        rate2: 38.5,
        useMaterial: 315,
        batch: 315,
      }),
    ).toBeCloseTo(1.5, 8)
    expect(rowCosting({ formulaType: 'scrap_burn', rate: 40, rate2: 2, batch: 0 })).toBe(-2)
    expect(rowCosting({ formulaType: 'runner', rate: 12.6, rate2: 7.1 })).toBeCloseTo(7.1, 8)
    expect(
      rowCosting({ formulaType: 'casting_price', rate: 8.96, rate2: 2, useMaterial: 1, batch: 1 }),
    ).toBeCloseTo(2, 8)
  })

  it('reads a pre-formula flat ₹/kg row back as a fixed amount', () => {
    expect(formulaOf({ batch: 1, useMaterial: 1 })).toBe('manual')
    expect(formulaOf({ formula_type: 'standard', batch: 1, useMaterial: 1 })).toBe('manual')
    expect(formulaOf({ formula_type: 'standard', batch: 315, useMaterial: 1 })).toBe('standard')
    expect(formulaOf({ formula_type: 'runner', batch: 1, useMaterial: 1 })).toBe('runner')
  })

  it('keeps every row of the sheet', () => {
    expect(COSTING_TEMPLATE).toHaveLength(18)
  })
})
