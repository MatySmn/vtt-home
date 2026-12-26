import { describe, expect, it } from 'vitest'
import { cellAt, cellCenter, cellCorners, cellsWithin } from './cells'
import {
  boxAround, boxCells, boxCellSize, boxOutline, gridFromBox, rectFromCorners, snapTokenCenter, snapWay, stepTokenCenter, tokenFootprint,
  tokenOutline, turnedGridType, visibleCenter, withCellSize, withGridType,
} from './grid'
import type { Grid, Point } from './types'

const grid: Grid = { type: 'square', cellWidth: 100, cellHeight: 100, offsetX: 10, offsetY: 20, visible: true }

const hexGrids: [string, Grid][] = [
  ['pointy', { type: 'hex-pointy', cellWidth: 100, cellHeight: 116, offsetX: 10, offsetY: 20, visible: true }],
  ['flat', { type: 'hex-flat', cellWidth: 116, cellHeight: 100, offsetX: 10, offsetY: 20, visible: true }],
]

function expectPoint(actual: Point, expected: Point) {
  expect(actual.x).toBeCloseTo(expected.x)
  expect(actual.y).toBeCloseTo(expected.y)
}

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

describe('snapWay', () => {
  it.each([['square', grid] as const, ...hexGrids])('keeps tokens of all sizes side by side on %s cells', (_, cells) => {
    for (let step = 0; step < 40; step++) {
      const way = snapWay({ x: step * 13.7, y: step * -8.3 }, cells)
      for (const size of [1, 2, 3, 4]) {
        const start = snapTokenCenter({ x: 500, y: 500 }, size, cells)
        const end = { x: start.x + way.x, y: start.y + way.y }
        expectPoint(snapTokenCenter(end, size, cells), end)
      }
    }
  })

  it('goes by whole cells', () => {
    expectPoint(snapWay({ x: 160, y: -40 }, grid), { x: 200, y: 0 })
  })
})

describe('without a grid', () => {
  const none: Grid = { ...grid, type: 'none' }
  const point = { x: 143, y: 291 }

  it.each([0.5, 1, 2])('a token of size %d stays where it is', (size) => {
    expect(snapTokenCenter(point, size, none)).toEqual(point)
  })

  it('a token still has a size and an outline', () => {
    expect(tokenFootprint(point, 2, none)).toEqual({ x: 43, y: 191, width: 200, height: 200 })
    expect(tokenOutline(point, 2, none)).toEqual([{ x: 43, y: 191 }, { x: 243, y: 191 }, { x: 243, y: 391 }, { x: 43, y: 391 }])
  })

  it('arrow keys move a token by its size at one cell', () => {
    expect(stepTokenCenter(point, { x: 1, y: 0 }, none)).toEqual({ x: 243, y: 291 })
  })
})

describe('grid alignment box', () => {
  it('turns a box over 3 × 3 cells into a grid', () => {
    expect(gridFromBox({ type: 'square', x: 230, y: -40, width: 150, height: 120 }, true))
      .toEqual({ type: 'square', cellWidth: 50, cellHeight: 40, offsetX: 30, offsetY: 0, visible: true })
  })

  it('starts on the current grid', () => {
    expect(gridFromBox(boxAround(grid, { x: 500, y: 500 }), true)).toEqual(grid)
  })

  it('is drawn from any corner', () => {
    expect(rectFromCorners({ x: 300, y: 50 }, { x: 0, y: 350 })).toEqual({ x: 0, y: 50, width: 300, height: 300 })
  })
})

describe.each(hexGrids)('tokens on %s hexagons', (_, hex) => {
  const cell = { a: 4, b: 3 }
  const center = cellCenter(hex, cell)
  const near = { x: center.x + 12, y: center.y - 9 }

  it.each([0.5, 1, 3])('snap to the center of a cell at size %d', (size) => {
    expectPoint(snapTokenCenter(near, size, hex), center)
  })

  it.each([2, 4])('snap to a corner at size %d', (size) => {
    const snapped = snapTokenCenter(near, size, hex)
    expect(cellCorners(hex, cell).some(corner => Math.hypot(corner.x - snapped.x, corner.y - snapped.y) < 1e-6)).toBe(true)
  })

  it.each([[1, 6], [2, 12], [3, 18], [4, 24]])('of size %d cover whole cells', (size, sides) => {
    expect(tokenOutline(snapTokenCenter(near, size, hex), size, hex)).toHaveLength(sides)
  })

  it('cover 3 cells at size 2 and 12 cells at size 4', () => {
    expect(cellsWithin(hex, snapTokenCenter(near, 2, hex), 1)).toHaveLength(3)
    expect(cellsWithin(hex, snapTokenCenter(near, 4, hex), 2)).toHaveLength(12)
  })

  it('take their outline along when they are not snapped', () => {
    const outline = tokenOutline(near, 1, hex)
    cellCorners(hex, cell).forEach(corner => expect(outline.some(point =>
      Math.hypot(point.x - corner.x - 12, point.y - corner.y + 9) < 1e-6)).toBe(true))
  })

  it.each([1, 2])('move to a neighbor with the arrow keys and back at size %d', (size) => {
    const start = snapTokenCenter(near, size, hex)
    for (const step of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      const next = stepTokenCenter(start, step, hex)
      expectPoint(snapTokenCenter(next, size, hex), next)
      expectPoint(stepTokenCenter(next, { x: -step.x, y: -step.y }, hex), start)
      if (size === 1) {
        expect(cellsWithin(hex, start, 1)).toContainEqual(cellAt(hex, next))
        expect(cellAt(hex, next)).not.toEqual(cellAt(hex, start))
      }
    }
  })
})

it('moves tokens on squares by one cell', () => {
  expect(stepTokenCenter({ x: 160, y: 270 }, { x: 0, y: -1 }, grid)).toEqual({ x: 160, y: 170 })
})

describe.each(hexGrids)('the alignment box on %s hexagons', (_, hex) => {
  const box = boxAround(hex, { x: 500, y: 500 })

  it('has all four corners on corners of cells', () => {
    const { grid: boxGrid, cells } = boxCells(box)
    const cellPoints = cells.flatMap(cell => cellCorners(boxGrid, cell))
    for (const corner of [box, { x: box.x + box.width, y: box.y }, { x: box.x, y: box.y + box.height }, { x: box.x + box.width, y: box.y + box.height }]) {
      expect(cellPoints.some(point => Math.hypot(point.x - corner.x, point.y - corner.y) < 1e-6)).toBe(true)
    }
    expect(boxOutline(box)).toHaveLength(26)
  })

  it('starts on the current grid', () => {
    const result = gridFromBox(box, true)
    expect(result).toMatchObject({ type: hex.type, visible: true })
    expect(result.cellWidth).toBeCloseTo(hex.cellWidth)
    expect(result.cellHeight).toBeCloseTo(hex.cellHeight)
    // The first cell may be in another row than before, but the pattern is the same.
    const center = cellCenter(result, { a: 0, b: 0 })
    expectPoint(cellCenter(hex, cellAt(hex, center)), center)
  })

  it('keeps its corner when a cell size is typed in', () => {
    const next = withCellSize(box, { width: 60 })
    expectPoint(next, box)
    expect(boxCellSize(next).width).toBeCloseTo(60)
    expect(boxCellSize(next).height).toBeCloseTo(hex.cellHeight)
  })
})

describe('switching the type of the grid', () => {
  const box = boxAround(grid, { x: 500, y: 500 })

  it('makes regular hexagons out of squares, with the same distance between cells', () => {
    const { width, height } = boxCellSize(withGridType(box, 'hex-pointy'))
    expect(width).toBeCloseTo(100)
    expect(height).toBeCloseTo(200 / Math.sqrt(3))
  })

  it('and back restores the grid', () => {
    const back = withGridType(withGridType(withGridType(box, 'hex-pointy'), 'hex-flat'), 'square')
    expectPoint(back, box)
    expect(back.width).toBeCloseTo(box.width)
    expect(back.height).toBeCloseTo(box.height)
  })

  it('to none and back restores the grid', () => {
    for (const before of [grid, ...hexGrids.map(([, hex]) => hex)]) {
      const box = boxAround(before, { x: 500, y: 500 })
      const after = gridFromBox(withGridType(withGridType(box, 'none'), before.type), true)
      expect(after.type).toBe(before.type)
      expect(after.cellWidth).toBeCloseTo(before.cellWidth)
      expect(after.offsetX).toBeCloseTo(before.offsetX)
      expect(after.offsetY).toBeCloseTo(before.offsetY)
    }
  })

  it('counts a quarter turn of the map', () => {
    expect(turnedGridType('hex-pointy', 90)).toBe('hex-flat')
    expect(turnedGridType('hex-flat', 270)).toBe('hex-pointy')
    expect(turnedGridType('hex-flat', 180)).toBe('hex-flat')
    expect(turnedGridType('square', 90)).toBe('square')
    expect(turnedGridType('none', 90)).toBe('none')
  })
})

describe('visibleCenter', () => {
  const area = { x: 50, y: 50, width: 900, height: 700 }

  it('is the center of a map that shows completely', () => {
    expect(visibleCenter({ x: 100, y: 100, width: 200, height: 300 }, area)).toEqual({ x: 200, y: 250 })
  })

  it('is the center of the visible part when panels or the screen edge cover the rest', () => {
    expect(visibleCenter({ x: -1000, y: -1000, width: 1250, height: 3000 }, area)).toEqual({ x: 150, y: 400 })
  })

  it('is the center of the map when nothing of it shows', () => {
    expect(visibleCenter({ x: 2000, y: 0, width: 200, height: 100 }, area)).toEqual({ x: 2100, y: 50 })
  })
})
