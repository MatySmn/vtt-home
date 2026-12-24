import { describe, expect, it } from 'vitest'
import { displayAspect, frameRect, resizeFromCorner, turnedFrame, wholeMapFrame } from './frame'

describe('player view frame', () => {
  it('takes its shape from the first display', () => {
    expect(displayAspect([])).toBeCloseTo(16 / 9)
    expect(displayAspect([{ width: 1024, height: 768 }, { width: 1920, height: 1080 }])).toBeCloseTo(4 / 3)
  })

  it('is centered on its position', () => {
    expect(frameRect({ x: 500, y: 300, width: 400 }, 2)).toEqual({ x: 300, y: 200, width: 400, height: 200 })
  })

  it('can show a whole tall map', () => {
    expect(wholeMapFrame({ mapWidth: 1000, mapHeight: 2000, rotation: 0 }, 2)).toEqual({ x: 500, y: 1000, width: 4000 })
  })

  it('turns with the scene', () => {
    expect(frameRect({ x: 500, y: 300, width: 400 }, 2, 90)).toEqual({ x: 400, y: 100, width: 200, height: 400 })
    expect(wholeMapFrame({ mapWidth: 1000, mapHeight: 2000, rotation: 270 }, 2)).toEqual({ x: 500, y: 1000, width: 2000 })
    const frame = resizeFromCorner({ x: 0, y: 0 }, { x: 100, y: 300 }, 2, 10, 90)
    expect(frameRect(frame, 2, 90)).toEqual({ x: 0, y: 0, width: 150, height: 300 })
  })

  it('shows the same part of the map after turning, at most the whole map', () => {
    const scene = { mapWidth: 4000, mapHeight: 3000, rotation: 0 }
    const room = turnedFrame({ x: 1000, y: 1000, width: 400 }, scene, 2, 90)
    expect(frameRect(room, 2, 90)).toEqual({ x: 800, y: 600, width: 400, height: 800 })
    expect(turnedFrame(wholeMapFrame(scene, 2), scene, 2, 90)).toEqual(wholeMapFrame({ ...scene, rotation: 90 }, 2))
  })

  it('keeps the opposite corner in place while resizing', () => {
    const frame = resizeFromCorner({ x: 100, y: 100 }, { x: 0, y: 300 }, 2, 10)
    expect(frameRect(frame, 2)).toEqual({ x: -300, y: 100, width: 400, height: 200 })
  })
})
