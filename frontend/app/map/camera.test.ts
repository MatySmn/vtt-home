import { describe, expect, it } from 'vitest'
import { degreesToRadians, fitRect, lerpCamera, panBy, screenStepToWorld, screenToWorld, usableInsets, worldToScreen, zoomAt } from './camera'

const viewport = { width: 800, height: 600 }
const quarter = degreesToRadians(90)

describe('camera', () => {
  it('converts between screen and map coordinates', () => {
    for (const rotation of [0, quarter, 2.5]) {
      const camera = { x: 1000, y: 500, scale: 0.5, rotation }
      const point = { x: 1234, y: 321 }
      const back = screenToWorld(camera, viewport, worldToScreen(camera, viewport, point))
      expect(back.x).toBeCloseTo(point.x)
      expect(back.y).toBeCloseTo(point.y)
    }
  })

  it('turns the map clockwise', () => {
    const camera = { x: 0, y: 0, scale: 1, rotation: quarter }
    const right = worldToScreen(camera, viewport, { x: 100, y: 0 })
    expect(right.x).toBeCloseTo(400)
    expect(right.y).toBeCloseTo(400)
    expect(screenStepToWorld({ x: 1, y: 0 }, 90)).toEqual({ x: 0, y: -1 })
  })

  it('pans the map along with the pointer on a rotated map', () => {
    const camera = { x: 0, y: 0, scale: 2, rotation: quarter }
    const grabbed = screenToWorld(camera, viewport, { x: 100, y: 100 })
    const moved = screenToWorld(panBy(camera, 30, -20), viewport, { x: 130, y: 80 })
    expect(moved.x).toBeCloseTo(grabbed.x)
    expect(moved.y).toBeCloseTo(grabbed.y)
  })

  it('keeps the point under the cursor in place when zooming', () => {
    const camera = { x: 0, y: 0, scale: 1, rotation: quarter }
    const cursor = { x: 100, y: 450 }
    const before = screenToWorld(camera, viewport, cursor)
    const after = screenToWorld(zoomAt(camera, viewport, cursor, 2.5), viewport, cursor)
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
  })

  it('fits a rectangle inside the insets', () => {
    const rect = { x: 0, y: 0, width: 2000, height: 500 }
    const camera = fitRect(viewport, rect, { top: 100, right: 200, bottom: 100, left: 0 })
    expect(camera.scale).toBe(0.3)
    const topLeft = worldToScreen(camera, viewport, { x: 0, y: 0 })
    const bottomRight = worldToScreen(camera, viewport, { x: 2000, y: 500 })
    expect(topLeft.x).toBeCloseTo(0)
    expect(bottomRight.x).toBeCloseTo(600)
    expect((topLeft.y + bottomRight.y) / 2).toBeCloseTo(300)
  })

  it('ignores a side panel that covers most of a narrow screen', () => {
    const insets = { top: 52, right: 316, bottom: 8, left: 56 }
    expect(usableInsets({ width: 360, height: 740 }, insets)).toEqual({ ...insets, right: 0 })
    expect(usableInsets({ width: 1280, height: 800 }, insets)).toEqual(insets)
  })

  it('fits a turned rectangle by its turned size', () => {
    const rect = { x: 0, y: 0, width: 600, height: 1600 }
    const camera = fitRect(viewport, rect, { top: 0, right: 0, bottom: 0, left: 0 }, quarter)
    expect(camera.scale).toBeCloseTo(0.5)
    const corner = worldToScreen(camera, viewport, { x: 0, y: 1600 })
    expect(corner.x).toBeCloseTo(0)
    expect(corner.y).toBeCloseTo(150)
  })

  it('turns the shorter way round', () => {
    const from = { x: 0, y: 0, scale: 1, rotation: degreesToRadians(270) }
    const to = { x: 0, y: 0, scale: 1, rotation: 0 }
    expect(lerpCamera(from, to, 0.5).rotation).toBeCloseTo(degreesToRadians(315))
  })
})
