import { describe, expect, it } from 'vitest'
import { tokenFootprint } from '../../lib/grid'
import type { Grid, Token } from '../../lib/types'
import { topmostTokenAt } from './hit'

const hex: Grid = { type: 'hex-pointy', cellWidth: 100, cellHeight: 120, offsetX: 0, offsetY: 0, visible: true }

function token(id: string, x: number, y: number, size: number): Token {
  return { id, sceneId: 'scene', imageId: 'image', name: id, x, y, size, number: null, member: null, isPlayer: false }
}

describe('topmostTokenAt', () => {
  it.each([1, 2, 3, 4])('finds a token of size %d on hexagons everywhere on its image', (size) => {
    const big = token('big', 1000, 1000, size)
    const { x, y, width, height } = tokenFootprint(big, size, hex)
    for (const across of [0.01, 0.25, 0.5, 0.75, 0.99]) {
      for (const down of [0.01, 0.25, 0.5, 0.75, 0.99]) {
        expect(topmostTokenAt([big], { x: x + across * width, y: y + down * height }, hex)?.id).toBe('big')
      }
    }
    expect(topmostTokenAt([big], { x: x - 0.2 * width, y }, hex)).toBeUndefined()
  })

  it('takes the upper one of two tokens', () => {
    expect(topmostTokenAt([token('lower', 0, 0, 2), token('upper', 0, 0, 1)], { x: 0, y: 0 }, hex)?.id).toBe('upper')
  })

  it('prefers a visible token over the empty corner of the one above', () => {
    // Near the tip of a hexagon, where the corner of the big image covers it.
    const lower = token('lower', 0, 0, 1)
    const big = token('big', 130, 130, 2)
    expect(topmostTokenAt([lower, big], { x: 38, y: 32 }, hex)?.id).toBe('lower')
    expect(topmostTokenAt([big], { x: 38, y: 32 }, hex)?.id).toBe('big')
  })
})
