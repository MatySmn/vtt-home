import { describe, expect, it } from 'vitest'
import { parseNumber, toCells, toLength } from './cell-size'
import type { CellSize } from './cell-size'

const meters: CellSize = { amount: 1.5, unit: 'meters' }

describe('lengths', () => {
  it('converts cells into the unit and back', () => {
    expect(toLength(4, { amount: 5, unit: 'feet' })).toBe(20)
    expect(toLength(3, meters)).toBe(4.5)
    expect(toCells(4.5, meters)).toBe(3)
    expect(toLength(3, { amount: 1, unit: 'cells' })).toBe(3)
  })

  it('rounds to two decimals', () => {
    expect(toLength(3, { amount: 0.1, unit: 'meters' })).toBe(0.3)
    expect(toLength(1 / 3, meters)).toBe(0.5)
  })
})

describe('parseNumber', () => {
  it('reads a point and a comma', () => {
    expect(parseNumber('1.5')).toBe(1.5)
    expect(parseNumber(' 1,5 ')).toBe(1.5)
  })

  it('refuses everything else', () => {
    expect(['5 ft', '1,000,000', 'abc'].map(parseNumber)).toEqual([Number.NaN, Number.NaN, Number.NaN])
  })
})
