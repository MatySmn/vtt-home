import { describe, expect, it } from 'vitest'
import { cellsWithin } from '~/lib/cells'
import { snapTokenCenter } from '~/lib/grid'
import type { Grid, GridType, Point } from '~/lib/types'
import { freePlaces } from './places'

const gridOf = (type: GridType): Grid => ({ type, cellWidth: 100, cellHeight: 100, offsetX: 0, offsetY: 0, visible: true })
const map = { width: 2000, height: 2000 }
const key = ({ x, y }: Point) => `${x.toFixed(2)},${y.toFixed(2)}`

describe('places for a group', () => {
  it.each(['square', 'hex-pointy', 'hex-flat', 'none'] as const)('are different cells on the map (%s)', (type) => {
    const places = freePlaces({ x: 1010, y: 990 }, 40, [], map, gridOf(type), true)
    expect(new Set(places.map(key)).size).toBe(40)
    // 40 cells fit into a circle with a radius of about 3.6 cells.
    expect(Math.max(...places.map(place => Math.hypot(place.x - 1010, place.y - 990)))).toBeLessThan(450)
  })

  it('start with the cell under the pointer', () => {
    expect(freePlaces({ x: 1010, y: 990 }, 3, [], map, gridOf('square'), true)[0]).toEqual({ x: 1050, y: 950 })
  })

  it('start at the pointer without snapping', () => {
    expect(freePlaces({ x: 1010, y: 990 }, 3, [], map, gridOf('square'), false)[0]).toEqual({ x: 1010, y: 990 })
  })

  it('avoid other tokens, also big ones', () => {
    const dragon = { x: 1050, y: 950, size: 3 }
    for (const { x, y } of freePlaces({ x: 1010, y: 990 }, 12, [dragon], map, gridOf('square'), true)) {
      expect(Math.max(Math.abs(x - dragon.x), Math.abs(y - dragon.y))).toBeGreaterThanOrEqual(200)
    }
  })

  it.each([[1, 1], [2, 3], [3, 7], [4, 12]])('fill the cells around a token of size %d on hexagons, which covers %d', (size, covered) => {
    // Regular hexagons, 100 pixels from one center to the next.
    const grid = { ...gridOf('hex-pointy'), cellHeight: 200 / Math.sqrt(3) }
    const center = snapTokenCenter({ x: 1000, y: 1000 }, size, grid)
    const near = cellsWithin(grid, center, 4).length
    const places = freePlaces(center, near - covered, [{ ...center, size }], map, grid, true)
    expect(Math.max(...places.map(({ x, y }) => Math.hypot(x - center.x, y - center.y)))).toBeLessThan(401)
  })

  it('stay on the map', () => {
    for (const { x, y } of freePlaces({ x: 5, y: 5 }, 20, [], map, gridOf('square'), true)) {
      expect(Math.min(x, y)).toBeGreaterThan(0)
    }
  })

  it('stack on a map without room', () => {
    const places = freePlaces({ x: 50, y: 50 }, 6, [], { width: 200, height: 200 }, gridOf('square'), true)
    expect(places).toHaveLength(6)
    expect(new Set(places.map(key)).size).toBe(4)
  })
})
