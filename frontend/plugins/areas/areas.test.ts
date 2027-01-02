import { describe, expect, it } from 'vitest'
import { cellCenter } from '~/lib/cells'
import type { Grid, Point } from '~/lib/types'
import { areaAt, areaHandle, drawnTo, sizeLabel, snapPlace, snapStart, withSize } from './areas'
import type { Area } from './areas'

const base = { offsetX: 10, offsetY: 20, visible: true }
const square: Grid = { ...base, type: 'square', cellWidth: 100, cellHeight: 80 }
const hex: Grid = { ...base, type: 'hex-pointy', cellWidth: 100, cellHeight: 115.47 }
const none: Grid = { ...base, type: 'none', cellWidth: 100, cellHeight: 100 }

/** A point in cells from the top-left corner of the grid. */
const at = (column: number, row: number, grid = square): Point => ({ x: grid.offsetX + column * grid.cellWidth, y: grid.offsetY + row * grid.cellHeight })
const area = (changes: Partial<Area> = {}): Area => ({ id: 'a', shape: 'circle', size: 2, width: 1, direction: 0, color: '#fff', hidden: false, ...at(5, 5), ...changes })

describe('snapping', () => {
  it('puts a circle on centers, corners and sides of squares', () => {
    expect(snapPlace({ x: 262, y: 185 }, area(), square)).toEqual(at(2.5, 2))
    expect(snapPlace({ x: 205, y: 178 }, area(), square)).toEqual(at(2, 2))
  })

  it('lets a square cover whole cells', () => {
    expect(snapPlace(at(3.4, 3.4), area({ shape: 'square', size: 1 }), square)).toEqual(at(3.5, 3.5))
    expect(snapPlace(at(3.4, 3.4), area({ shape: 'square', size: 2 }), square)).toEqual(at(3, 3))
    expect(snapStart(at(3.4, 3.4), area({ shape: 'square' }), square)).toEqual(at(3, 3))
  })

  it('uses the closest center or corner of hexagons', () => {
    const center = cellCenter(hex, { a: 2, b: 1 })
    expect(snapPlace({ x: center.x + 5, y: center.y - 5 }, area(), hex)).toEqual(center)
    expect(snapPlace({ x: center.x + 2, y: center.y - 50 }, area(), hex).y).toBeCloseTo(center.y - hex.cellHeight / 2)
  })

  it('leaves the place as it is without a grid', () => {
    expect(snapPlace({ x: 12.3, y: 45.6 }, area(), none)).toEqual({ x: 12.3, y: 45.6 })
  })
})

describe('drawing', () => {
  it('rounds to whole cells and steps of 5°, unless it is free', () => {
    const cone = area({ shape: 'cone' })
    expect(drawnTo(cone, at(1, 1), at(4.2, 1.2), square, false)).toMatchObject({ ...at(1, 1), size: 3, direction: 5 })
    expect(drawnTo(cone, at(1, 1), at(1, 1), square, false).size).toBe(1)
    expect(drawnTo(cone, at(1, 1), at(1, 3.5), square, true)).toMatchObject({ size: 2.5, direction: 90 })
  })

  it('draws a square from corner to corner in every direction', () => {
    expect(drawnTo(area({ shape: 'square' }), at(4, 4), at(1.9, 3), square, false)).toMatchObject({ ...at(3, 3), size: 2 })
  })

  it('puts the handle where the size ends', () => {
    expect(areaHandle(area({ direction: 180 }), square)).toMatchObject({ x: at(3, 5).x, y: expect.closeTo(at(3, 5).y) })
    expect(areaHandle(area({ shape: 'square' }), square)).toEqual(at(6, 6))
  })
})

describe('withSize', () => {
  it('keeps the corner of a square, so it stays on whole cells', () => {
    expect(withSize(area({ shape: 'square', size: 2 }), 3, square)).toMatchObject({ size: 3, ...at(5.5, 5.5) })
  })

  it('keeps the place of the other shapes', () => {
    expect(withSize(area({ shape: 'cone', direction: 90 }), 3, square)).toMatchObject({ size: 3, ...at(5, 5) })
  })
})

describe('areaAt', () => {
  it('finds the small area inside the large one', () => {
    const areas = [area({ id: 'small', size: 1 }), area({ id: 'large', size: 4 })]
    expect(areaAt(areas, at(5.2, 5), square)?.id).toBe('small')
    expect(areaAt(areas, at(8, 5), square)?.id).toBe('large')
    expect(areaAt(areas, at(0, 0), square)).toBeUndefined()
  })
})

describe('sizeLabel', () => {
  it('names both sides where they matter', () => {
    const label = (shape: Area['shape']) => sizeLabel(area({ shape, size: 3 }), cells => String(cells * 5))
    expect([label('circle'), label('square'), label('line')]).toEqual(['15', '15 × 15', '15 × 5'])
  })
})
