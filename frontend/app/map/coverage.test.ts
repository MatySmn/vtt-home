import { describe, expect, it } from 'vitest'
import { cellCenter, cellsWithin, nearestCorner } from '~/lib/cells'
import type { Grid, Point, Token } from '~/lib/types'
import { hitsToken } from './coverage'

const base = { offsetX: 10, offsetY: 20, visible: true }
const square: Grid = { ...base, type: 'square', cellWidth: 100, cellHeight: 80 }
const hex: Grid = { ...base, type: 'hex-pointy', cellWidth: 100, cellHeight: 115.47 }
const none: Grid = { ...base, type: 'none', cellWidth: 100, cellHeight: 100 }

/** A point in cells from the top-left corner of the squares. */
const at = (column: number, row: number): Point => ({ x: square.offsetX + column * square.cellWidth, y: square.offsetY + row * square.cellHeight })
const token = (place: Point, size = 1): Token => ({ id: 't', sceneId: 's', imageId: 'i', name: '', ...place, size, number: null, member: null, isPlayer: false })
const block = (column: number, row: number, width: number, height: number): Point[] =>
  [at(column, row), at(column + width, row), at(column + width, row + height), at(column, row + height)]
const circle = ({ x, y }: Point, radius: number): Point[] =>
  Array.from({ length: 64 }, (_, index) => ({ x: x + radius * Math.cos(index * Math.PI / 32), y: y + radius * Math.sin(index * Math.PI / 32) }))

describe('hitsToken', () => {
  it('needs half of the cell', () => {
    expect(hitsToken(block(1, 2, 4, 0.5), token(at(1.5, 2.5)), square)).toBe(true)
    expect(hitsToken(block(1, 2, 4, 0.4), token(at(1.5, 2.5)), square)).toBe(false)
    expect(hitsToken(block(1, 2, 4, 1), token(at(5.5, 2.5)), square)).toBe(false)
  })

  it('needs only one cell of a large token', () => {
    expect(hitsToken(block(1, 1, 1, 1), token(at(2, 2), 2), square)).toBe(true)
    expect(hitsToken(block(1, 1, 1, 1), token(at(3, 2), 2), square)).toBe(false)
  })

  it('works with hexagons and without a grid', () => {
    const center = cellCenter(hex, { a: 3, b: 2 })
    const neighbor = cellCenter(hex, { a: 4, b: 2 })
    expect([center, neighbor].map(place => hitsToken(circle(center, 60), token(place), hex))).toEqual([true, false])
    expect([120, 210].map(x => hitsToken(circle({ x: 100, y: 100 }, 100), token({ x, y: 100 }), none))).toEqual([true, false])
  })
})

describe('tokens that do not fill whole cells of the grid', () => {
  it('counts a small token by its own size', () => {
    expect(hitsToken(block(1.5, 2.5, 0.5, 0.5), token(at(1.75, 2.75), 0.5), square)).toBe(true)
    expect(hitsToken(block(1, 2, 0.5, 1), token(at(1.75, 2.75), 0.5), square)).toBe(false)
  })

  it('takes the cells along with a token between them', () => {
    expect(hitsToken(block(1.3, 2, 2, 1), token(at(1.1, 2.5)), square)).toBe(false)
    expect(hitsToken(block(1, 2, 0.6, 1), token(at(1.1, 2.5)), square)).toBe(true)
  })

  it('needs only one cell of a large token without a grid', () => {
    const big = token({ x: 200, y: 200 }, 2)
    const cellAt = (x: number, y: number) => [{ x, y }, { x: x + 100, y }, { x: x + 100, y: y + 100 }, { x, y: y + 100 }]
    expect([hitsToken(cellAt(100, 100), big, none), hitsToken(cellAt(20, 100), big, none)]).toEqual([true, false])
  })

  it('covers three hexagons with a token of size 2, also between them', () => {
    const corner = nearestCorner(hex, { x: 400, y: 400 })
    const [cell] = cellsWithin(hex, corner, 1).map(cell => cellCenter(hex, cell))
    const shifted = { x: corner.x + 30, y: corner.y }
    expect(hitsToken(circle(cell!, 50), token(corner, 2), hex)).toBe(true)
    expect(hitsToken(circle({ x: cell!.x + 30, y: cell!.y }, 50), token(shifted, 2), hex)).toBe(true)
  })
})
