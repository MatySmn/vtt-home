import type { Point } from '~/lib/types'

/** Slows down towards the end. Most of the way happens in the first frames, so nothing feels like waiting. */
export function easeOut(t: number): number {
  return 1 - (1 - t) ** 3
}

export function lerpPoint(from: Point, to: Point, t: number): Point {
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
}
