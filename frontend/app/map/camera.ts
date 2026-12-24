import type { Point, Rect, Size } from '~/lib/types'

/**
 * The map point at the center of the screen, the screen pixels per map pixel
 * and the clockwise rotation of the map on the screen in radians.
 */
export interface Camera {
  x: number
  y: number
  scale: number
  rotation: number
}

export const MIN_SCALE = 0.02
export const MAX_SCALE = 8

/** Turns a vector clockwise on the screen (y points down). */
function turn(point: Point, angle: number): Point {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return { x: point.x * cos - point.y * sin, y: point.x * sin + point.y * cos }
}

export function degreesToRadians(degrees: number): number {
  return (degrees * Math.PI) / 180
}

export function worldToScreen(camera: Camera, viewport: Size, point: Point): Point {
  const turned = turn({ x: point.x - camera.x, y: point.y - camera.y }, camera.rotation)
  return {
    x: turned.x * camera.scale + viewport.width / 2,
    y: turned.y * camera.scale + viewport.height / 2,
  }
}

export function screenToWorld(camera: Camera, viewport: Size, point: Point): Point {
  const offset = screenOffsetToWorld(camera, { x: point.x - viewport.width / 2, y: point.y - viewport.height / 2 })
  return { x: camera.x + offset.x, y: camera.y + offset.y }
}

/** A distance on the screen as a distance on the map. */
function screenOffsetToWorld(camera: Camera, offset: Point): Point {
  const turned = turn(offset, -camera.rotation)
  return { x: turned.x / camera.scale, y: turned.y / camera.scale }
}

/** A screen direction such as an arrow key as a map direction, for scenes rotated in quarter turns. */
export function screenStepToWorld(step: Point, rotationDegrees: number): Point {
  const turned = turn(step, degreesToRadians(-rotationDegrees))
  return { x: Math.round(turned.x), y: Math.round(turned.y) }
}

export function panBy(camera: Camera, dx: number, dy: number): Camera {
  const offset = screenOffsetToWorld(camera, { x: dx, y: dy })
  return { ...camera, x: camera.x - offset.x, y: camera.y - offset.y }
}

/** Zooms by factor while the map point under the screen point stays in place. */
export function zoomAt(camera: Camera, viewport: Size, screenPoint: Point, factor: number): Camera {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, camera.scale * factor))
  const anchor = screenToWorld(camera, viewport, screenPoint)
  const offset = screenOffsetToWorld({ ...camera, scale }, { x: screenPoint.x - viewport.width / 2, y: screenPoint.y - viewport.height / 2 })
  return { ...camera, scale, x: anchor.x - offset.x, y: anchor.y - offset.y }
}

/** Screen space at each edge that the map should keep clear, e.g. for floating panels. */
export interface Insets {
  top: number
  right: number
  bottom: number
  left: number
}

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 }

// Less room than this between the panels is no use for a map.
const MIN_FREE_WIDTH = 200

/** The insets without the right one when it leaves too little room, as the side panel does on a phone. */
export function usableInsets(viewport: Size, insets: Insets): Insets {
  const free = viewport.width - insets.left - insets.right
  return free < MIN_FREE_WIDTH ? { ...insets, right: 0 } : insets
}

/** The camera that shows the whole rectangle, turned by rotation, in the area inside the insets. */
export function fitRect(viewport: Size, rect: Rect, insets: Insets = NO_INSETS, rotation = 0): Camera {
  const width = Math.max(1, viewport.width - insets.left - insets.right)
  const height = Math.max(1, viewport.height - insets.top - insets.bottom)
  const cos = Math.abs(Math.cos(rotation))
  const sin = Math.abs(Math.sin(rotation))
  const scale = Math.min(width / (rect.width * cos + rect.height * sin), height / (rect.width * sin + rect.height * cos))
  // The free area's center is off the screen center when the insets differ.
  const shift = screenOffsetToWorld({ x: 0, y: 0, scale, rotation }, {
    x: (insets.left - insets.right) / 2,
    y: (insets.top - insets.bottom) / 2,
  })
  return {
    x: rect.x + rect.width / 2 - shift.x,
    y: rect.y + rect.height / 2 - shift.y,
    scale,
    rotation,
  }
}

/** Blends two cameras; the rotation takes the shorter way round. */
export function lerpCamera(from: Camera, to: Camera, t: number): Camera {
  const turnBy = Math.atan2(Math.sin(to.rotation - from.rotation), Math.cos(to.rotation - from.rotation))
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    scale: from.scale * (to.scale / from.scale) ** t,
    rotation: from.rotation + turnBy * t,
  }
}
