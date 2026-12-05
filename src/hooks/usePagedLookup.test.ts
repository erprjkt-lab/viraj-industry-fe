import { describe, expect, it } from 'vitest'
import { savedItemLabels, savedLabelRender, savedLabels } from './usePagedLookup'

describe('saved labels', () => {
  const render = savedLabelRender({
    ...savedLabels([
      ['73', 'Acme Steels'],
      [null, 'skipped'],
      ['9', undefined],
    ]),
    ...savedItemLabels([{ itemId: 5, itemCode: 'RM-005', itemName: 'MS Rod' }]),
  })

  it('keeps the label of a loaded option', () => {
    expect(render({ label: 'Loaded name', value: '73' })).toBe('Loaded name')
  })

  it('falls back to the saved name when the value is not loaded', () => {
    expect(render({ label: undefined, value: '73' })).toBe('Acme Steels')
    expect(render({ label: undefined, value: 5 })).toBe('RM-005 — MS Rod')
  })

  it('shows the raw value only when nothing is known about it', () => {
    expect(render({ label: undefined, value: '9' })).toBe('9')
  })
})
