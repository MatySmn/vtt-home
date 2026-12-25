import { describe, expect, it } from 'vitest'
import { cellAt, cellCenter, cellCorners, cellPitch, cellsWithin, gridLines, nearestCorner, outlineAround } from './cells'
import type { Grid, Point } from './types'

const base = { offsetX: 13, offsetY: 27, visible: true }
const square: Grid = { ...base, type: 'square', cellWidth: 100, cellHeight: 80 }
// The second one is distorted: regular hexagons would be 115.47 high or wide.
const pointy: Grid = { ...base, type: 'hex-pointy', cellWidth: 100, cellHeight: 120 }
const flat: Grid = { ...base, type: 'hex-flat', cellWidth: 120, cellHeight: 100 }
const grids: [string, Grid][] = [['squares', square], ['pointy hexagons', pointy], ['flat hexagons', flat]]

/** The length of the lines in cells, so distorted grids compare to regular ones. */
function length(grid: Grid, lines: [Point, Point][]): number {
  const { width, height } = cellPitch(grid)
  return lines.reduce((sum, [from, to]) => sum + Math.hypot((to.x - from.x) / width, (to.y - from.y) / height), 0)
}

describe.each(grids)('%s', (_, grid) => {
  const cell = { a: 3, b: -2 }
  const center = cellCenter(grid, cell)
  const corners = cellCorners(grid, cell)

  it('fill the box given by width and height', () => {
    const xs = corners.map(corner => corner.x)
    const ys = corners.map(corner => corner.y)
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(grid.cellWidth)
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(grid.cellHeight)
  })

  it('start at the offset', () => {
    const first = cellCorners(grid, { a: 0, b: 0 })
    expect(Math.min(...first.map(corner => corner.x))).toBeCloseTo(grid.offsetX)
    expect(Math.min(...first.map(corner => corner.y))).toBeCloseTo(grid.offsetY)
  })

  it('contain the points up to their sides and corners', () => {
    const between = (from: Point, to: Point, t: number) => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t })
    corners.forEach((corner, index) => {
      const side = between(corner, corners[(index + 1) % corners.length]!, 0.5)
      for (const edge of [corner, side]) {
        expect(cellAt(grid, between(center, edge, 0.98))).toEqual(cell)
        expect(cellAt(grid, between(center, edge, 1.02))).not.toEqual(cell)
      }
    })
  })

  it('have neighbors one cell away', () => {
    expect(cellsWithin(grid, center, 1)).toHaveLength(grid === square ? 5 : 7)
    expect(cellsWithin(grid, center, 0.5)).toEqual([cell])
  })

  it('meet at the nearest corner', () => {
    const corner = corners[1]!
    const nearest = nearestCorner(grid, { x: corner.x + 4, y: corner.y - 3 })
    expect(nearest.x).toBeCloseTo(corner.x)
    expect(nearest.y).toBeCloseTo(corner.y)
  })
})

describe('the outline of a group of cells', () => {
  it('leaves out the sides between the cells', () => {
    const around = (grid: Grid) => outlineAround(grid, cellsWithin(grid, cellCenter(grid, { a: 0, b: 0 }), 1))
    expect(around(square)).toHaveLength(12)
    expect(around(pointy)).toHaveLength(18)
    expect(around(flat)).toHaveLength(18)
  })

  it('stays closed at uneven sizes and offsets', () => {
    const grid = { ...pointy, cellWidth: 33.335, cellHeight: 38.4915, offsetX: 0.005 }
    expect(outlineAround(grid, cellsWithin(grid, cellCenter(grid, { a: 7, b: 5 }), 2))).toHaveLength(30)
  })
})

describe('grid lines', () => {
  const area = { x: 0, y: 0, width: 950, height: 700 }

  it.each(grids)('of %s stay inside the area', (_, grid) => {
    for (const { x, y } of gridLines(grid, area).flat()) {
      expect(x).toBeGreaterThanOrEqual(-1e-6)
      expect(x).toBeLessThanOrEqual(area.width + 1e-6)
      expect(y).toBeGreaterThanOrEqual(-1e-6)
      expect(y).toBeLessThanOrEqual(area.height + 1e-6)
    }
  })

  it.each([['pointy', pointy], ['flat', flat]])('draw each side of %s hexagons once', (_, grid) => {
    // A cell inside the area has all six sides, shared or not.
    const middle = cellCenter(grid, cellAt(grid, { x: 450, y: 350 }))
    const lines = gridLines(grid, area).filter(([from, to]) =>
      Math.hypot(((from.x + to.x) / 2 - middle.x) / grid.cellWidth, ((from.y + to.y) / 2 - middle.y) / grid.cellHeight) < 0.6)
    expect(lines).toHaveLength(6)
    expect(length(grid, lines)).toBeCloseTo(6 / Math.sqrt(3))
  })

  it('are missing without a grid', () => {
    expect(gridLines({ ...grids[0]![1], type: 'none' }, { x: 0, y: 0, width: 500, height: 500 })).toEqual([])
  })

  it('keep the part of a side that reaches into the area', () => {
    const { x, y } = cellCorners(pointy, { a: 2, b: 2 })[1]!
    const lines = gridLines(pointy, { x: x - 5, y: y + 10, width: 10, height: 20 })
    expect(lines).toHaveLength(1)
    expect(lines[0]!.map(point => point.y - y)).toEqual([expect.closeTo(10), expect.closeTo(30)])
  })
})
