import { describe, expect, it } from 'vitest'
import { halvings } from './textures'

describe('halvings', () => {
  it.each([
    [2, 0],
    [1, 0],
    [0.5, 0],
    [0.35, 1],
    [0.25, 1],
    [0.17, 2],
    [25 / 512, 3],
  ])('at scale %d halves %d times', (scale, times) => {
    expect(halvings(scale)).toBe(times)
  })

  it('keeps enough image pixels to be sharp, but not so many that some are skipped', () => {
    for (let scale = 0.02; scale < 0.35; scale += 0.01) {
      const pixels = 0.5 ** halvings(scale) / scale
      expect(pixels).toBeGreaterThan(1.41)
      expect(pixels).toBeLessThan(2.83)
    }
  })
})
