import { describe, expect, it } from 'vitest'
import type { Point } from '~/lib/types'
import { tokenGlides } from './glide'

function setup() {
  const frames: ((t: number) => void)[] = []
  const drawn: Record<string, Point> = {}
  const glides = tokenGlides((_, frame) => frames.push(frame), (id, place) => (drawn[id] = place))
  return { frames, drawn, glides }
}

describe('tokenGlides', () => {
  it('shows a new token at its place at once', () => {
    const { frames, glides } = setup()
    expect(glides.placeOf('a', { x: 10, y: 20 })).toEqual({ x: 10, y: 20 })
    expect(frames).toHaveLength(0)
  })

  it('moves a token from its old to its new position', () => {
    const { frames, drawn, glides } = setup()
    glides.placeOf('a', { x: 0, y: 0 })
    expect(glides.placeOf('a', { x: 100, y: 50 })).toEqual({ x: 0, y: 0 })
    frames[0]!(0.5)
    expect(drawn.a!.x).toBeGreaterThan(50)
    expect(drawn.a!.x).toBeLessThan(100)
    frames[0]!(1)
    expect(drawn.a).toEqual({ x: 100, y: 50 })
  })

  it('keeps gliding when the token is only drawn again', () => {
    const { frames, drawn, glides } = setup()
    glides.placeOf('a', { x: 0, y: 0 })
    glides.placeOf('a', { x: 100, y: 0 })
    frames[0]!(0.5)
    expect(glides.placeOf('a', { x: 100, y: 0 })).toEqual(drawn.a)
    expect(frames).toHaveLength(1)
  })

  it('continues from the current place when the token moves again', () => {
    const { frames, drawn, glides } = setup()
    glides.placeOf('a', { x: 0, y: 0 })
    glides.placeOf('a', { x: 100, y: 0 })
    frames[0]!(0.5)
    const halfway = drawn.a!
    expect(glides.placeOf('a', { x: 0, y: 80 })).toEqual(halfway)
    frames[1]!(0)
    frames[0]!(1) // The first glide no longer has a say.
    expect(drawn.a).toEqual(halfway)
    frames[1]!(1)
    expect(drawn.a).toEqual({ x: 0, y: 80 })
  })

  it('does not glide from another scene', () => {
    const { frames, glides } = setup()
    glides.placeOf('a', { x: 0, y: 0 })
    glides.forget('a')
    expect(glides.placeOf('a', { x: 100, y: 0 })).toEqual({ x: 100, y: 0 })
    expect(frames).toHaveLength(0)
  })
})
