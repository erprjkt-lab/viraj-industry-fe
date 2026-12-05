import { describe, expect, it } from 'vitest'
import { mergedPage } from './mergedPage'

// Brute force: build both lists, concatenate, and check every page the helper
// describes matches the same slice of the whole list.
describe('mergedPage', () => {
  it('matches a plain slice of the concatenated list', () => {
    for (const size of [1, 3, 20])
      for (const firstTotal of [0, 1, 5, 20, 41])
        for (const secondTotal of [0, 2, 7, 40]) {
          const first = Array.from({ length: firstTotal }, (_, i) => `a${i}`)
          const second = Array.from({ length: secondTotal }, (_, i) => `b${i}`)
          const whole = [...first, ...second]
          const pages = Math.max(1, Math.ceil(whole.length / size))
          for (let page = 1; page <= pages; page++) {
            const m = mergedPage(page, size, firstTotal)
            const firstRows = first.slice((page - 1) * size, page * size).slice(0, m.fromFirst)
            const restSource = [...new Set(m.restPages)].flatMap(p =>
              second.slice((p - 1) * size, p * size),
            )
            const restRows = m.restCount > 0 ? restSource.slice(m.skip, m.skip + m.restCount) : []
            expect([...firstRows, ...restRows]).toEqual(whole.slice((page - 1) * size, page * size))
          }
        }
  })
})
