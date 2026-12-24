import { describe, expect, it } from 'vitest'
import { boxAround, boxFromCorners, gridFromBox, snapTokenCenter, tokenFootprint } from './grid'
import type { Grid } from './types'

const grid: Grid = { cellWidth: 100, cellHeight: 100, offsetX: 10, offsetY: 20, visible: true }

describe('snapTokenCenter', () => {
  it('puts a 1-cell token in the middle of a cell', () => {
    expect(snapTokenCenter({ x: 140, y: 290 }, 1, grid)).toEqual({ x: 160, y: 270 })
  })

  it('puts a 2-cell token on a grid crossing', () => {
    expect(snapTokenCenter({ x: 190, y: 230 }, 2, grid)).toEqual({ x: 210, y: 220 })
  })

  it('snaps a half-cell token to half-cell steps', () => {
    expect(snapTokenCenter({ x: 70, y: 80 }, 0.5, grid)).toEqual({ x: 85, y: 95 })
  })

  it('snaps each direction to its own cell size', () => {
    const wide = { ...grid, cellWidth: 120, cellHeight: 80 }
    expect(snapTokenCenter({ x: 150, y: 150 }, 1, wide)).toEqual({ x: 190, y: 140 })
    expect(tokenFootprint({ x: 190, y: 140 }, 1, wide)).toEqual({ x: 130, y: 100, width: 120, height: 80 })
  })
})

describe('grid alignment box', () => {
  it('turns a box over 3 × 3 cells into a grid', () => {
    expect(gridFromBox({ x: 230, y: -40, width: 150, height: 120 }, true))
      .toEqual({ cellWidth: 50, cellHeight: 40, offsetX: 30, offsetY: 0, visible: true })
  })

  it('starts on the current grid', () => {
    expect(gridFromBox(boxAround(grid, { x: 500, y: 500 }), true)).toEqual(grid)
  })

  it('is drawn from any corner', () => {
    expect(boxFromCorners({ x: 300, y: 50 }, { x: 0, y: 350 })).toEqual({ x: 0, y: 50, width: 300, height: 300 })
  })
})
