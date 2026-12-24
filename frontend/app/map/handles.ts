import type { Graphics } from 'pixi.js'
import type { Point, Rect } from '~/lib/types'
import type { MapApi } from '~/plugin-api/types'

/** How close in screen pixels a press must be to grab a corner. */
const GRAB_DISTANCE_PX = 16
const HANDLE_RADIUS_PX = 7
const INK = 0x000000
const PAPER = 0xffffff

/** Corners in the order top-left, top-right, bottom-right, bottom-left. */
export function corners(rect: Rect): Point[] {
  const right = rect.x + rect.width
  const bottom = rect.y + rect.height
  return [{ x: rect.x, y: rect.y }, { x: right, y: rect.y }, { x: right, y: bottom }, { x: rect.x, y: bottom }]
}

export function oppositeCorner(rect: Rect, index: number): Point {
  return corners(rect)[(index + 2) % 4]!
}

/** The index of the corner of a map rectangle closest to a screen point, or -1 if none is near. */
export function grabbedCorner(map: MapApi, rect: Rect, screen: Point): number {
  const distances = corners(rect).map((corner) => {
    const position = map.worldToScreen(corner)
    return Math.hypot(position.x - screen.x, position.y - screen.y)
  })
  const closest = Math.min(...distances)
  return closest <= GRAB_DISTANCE_PX ? distances.indexOf(closest) : -1
}

export function contains(rect: Rect, point: Point): boolean {
  return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height
}

export function containsPoint(polygon: Point[], point: Point): boolean {
  let inside = false
  polygon.forEach((from, index) => {
    const to = polygon[(index + 1) % polygon.length]!
    if ((from.y > point.y) !== (to.y > point.y) && point.x < from.x + ((point.y - from.y) / (to.y - from.y)) * (to.x - from.x)) {
      inside = !inside
    }
  })
  return inside
}

/** The smallest rectangle around some points. */
export function boundsOf(points: Point[]): Rect {
  const xs = points.map(point => point.x)
  const ys = points.map(point => point.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

/** A map rectangle in screen pixels. Scenes turn in quarter turns, so it stays axis-aligned. */
export function screenRect(map: MapApi, rect: Rect): Rect {
  const a = map.worldToScreen(rect)
  const b = map.worldToScreen({ x: rect.x + rect.width, y: rect.y + rect.height })
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) }
}

/** Draws a map rectangle in screen space: a colored line on a dark edge, so it shows on any map. */
export function drawOutline(graphics: Graphics, map: MapApi, rect: Rect, color: number, width = 2): void {
  const { x, y, width: w, height: h } = screenRect(map, rect)
  graphics
    .rect(x, y, w, h)
    .stroke({ width: width + 2, color: INK, alpha: 0.5 })
    .rect(x, y, w, h)
    .stroke({ width, color, alpha: 0.95 })
}

/** A round handle at a point of the map: white with a colored ring. */
export function drawHandle(graphics: Graphics, map: MapApi, point: Point, color: number): void {
  const { x, y } = map.worldToScreen(point)
  graphics.circle(x, y, HANDLE_RADIUS_PX).fill(PAPER).stroke({ width: 2.5, color })
}

export function drawHandles(graphics: Graphics, map: MapApi, rect: Rect, color: number): void {
  corners(rect).forEach(corner => drawHandle(graphics, map, corner, color))
}

/** Darkens everything outside a map rectangle. */
export function dimOutside(graphics: Graphics, map: MapApi, rect: Rect, alpha: number): void {
  const { x, y, width, height } = screenRect(map, rect)
  const { width: screenWidth, height: screenHeight } = map.viewport
  graphics
    .rect(0, 0, screenWidth, Math.max(0, y))
    .rect(0, y + height, screenWidth, Math.max(0, screenHeight - y - height))
    .rect(0, y, Math.max(0, x), height)
    .rect(x + width, y, Math.max(0, screenWidth - x - width), height)
    .fill({ color: INK, alpha })
}

/** Darkens an area except for a polygon, which may reach past the area. */
export function dimAround(graphics: Graphics, area: Rect, polygon: Point[], alpha: number): void {
  const all = boundsOf([...corners(area), ...polygon])
  graphics.rect(all.x - 1, all.y - 1, all.width + 2, all.height + 2).fill({ color: INK, alpha }).poly(polygon).cut()
}
