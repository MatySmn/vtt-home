import type { Frame, Point, Rect, Scene, Viewport } from '~/lib/types'

export const DEFAULT_ASPECT = 16 / 9

/** The frame takes the shape of the first connected display, or 16:9. */
export function displayAspect(displays: Viewport[]): number {
  const display = displays[0]
  return display ? display.width / display.height : DEFAULT_ASPECT
}

/** Whether the display's edges run across the map's edges, at 90° and 270°. */
function isTurned(rotation: number): boolean {
  return rotation % 180 !== 0
}

/** The frame on the map. Its width runs along the display's horizontal edge, which turns with the scene. */
export function frameRect(frame: Frame, aspect: number, rotation = 0): Rect {
  const across = frame.width
  const down = frame.width / aspect
  const [width, height] = isTurned(rotation) ? [down, across] : [across, down]
  return { x: frame.x - width / 2, y: frame.y - height / 2, width, height }
}

/** The frame that shows the whole map. */
export function wholeMapFrame(scene: Pick<Scene, 'mapWidth' | 'mapHeight' | 'rotation'>, aspect: number): Frame {
  const [across, down] = isTurned(scene.rotation) ? [scene.mapHeight, scene.mapWidth] : [scene.mapWidth, scene.mapHeight]
  return { x: scene.mapWidth / 2, y: scene.mapHeight / 2, width: Math.max(across, down * aspect) }
}

/**
 * The frame after the scene turns to a new rotation: it shows the same part of
 * the map, but never more than the whole map.
 */
export function turnedFrame(frame: Frame, scene: Pick<Scene, 'mapWidth' | 'mapHeight' | 'rotation'>, aspect: number, rotation: number): Frame {
  const shown = frameRect(frame, aspect, scene.rotation)
  const [across, down] = isTurned(rotation) ? [shown.height, shown.width] : [shown.width, shown.height]
  const width = Math.max(across, down * aspect)
  const whole = wholeMapFrame({ ...scene, rotation }, aspect)
  return width >= whole.width ? whole : { x: frame.x, y: frame.y, width }
}

/** Resizes the frame from a dragged corner while the opposite corner stays fixed. */
export function resizeFromCorner(fixedCorner: Point, pointer: Point, aspect: number, minWidth: number, rotation = 0): Frame {
  const dx = Math.abs(pointer.x - fixedCorner.x)
  const dy = Math.abs(pointer.y - fixedCorner.y)
  const [across, down] = isTurned(rotation) ? [dy, dx] : [dx, dy]
  const width = Math.max(minWidth, across, down * aspect)
  const rect = frameRect({ x: 0, y: 0, width }, aspect, rotation)
  const directionX = pointer.x >= fixedCorner.x ? 1 : -1
  const directionY = pointer.y >= fixedCorner.y ? 1 : -1
  return { x: fixedCorner.x + (directionX * rect.width) / 2, y: fixedCorner.y + (directionY * rect.height) / 2, width }
}
