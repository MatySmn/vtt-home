import { describe, expect, it } from 'vitest'
import { cellCenter } from '~/lib/cells'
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
