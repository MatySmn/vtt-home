import { cellAt, cellCenter, cellPitch, nearestCorner } from '~/lib/cells'
import { snapTokenCenter } from '~/lib/grid'
import type { Grid, Point } from '~/lib/types'
import { signedSize } from '~/map/coverage'
import { containsPoint } from '~/map/handles'

export type Shape = 'circle' | 'cone' | 'square' | 'line'
export const SHAPES: Shape[] = ['circle', 'cone', 'square', 'line']

/** How an area looks, apart from its place. */
export interface AreaStyle {
  shape: Shape
  /** In cells: the radius of a circle, the side of a square, the length of a cone or a line. */
  size: number
  /** The width of a line in cells. A cone is as wide at its end as it is long. */
  width: number
  /** Where a cone or a line points, and where the handle of a circle is. Clockwise in degrees, 0 is right. */
  direction: number
  color: string
  /** Only the game master sees it. */
  hidden: boolean
}

/** An area at its place in map pixels: the center of a circle or square, the tip of a cone, the start of a line. */
export interface Area extends AreaStyle, Point {
  id: string
}

/** Saved for the scene, from bottom to top. Hidden areas are not part of it, because the shared display receives it. */
export interface SceneData {
  areas?: Area[]
}

/** Saved for the campaign, which only the game master receives: the hidden areas by the ID of their scene. */
export interface CampaignData {
  hidden?: Record<string, Area[]>
}

/** Named after damage types, so choosing one is quick at the table. */
export const COLORS = [
  { id: 'arcane', color: '#9b7bff' },
  { id: 'fire', color: '#f0442c' },
  { id: 'cold', color: '#47b4ff' },
  { id: 'poison', color: '#7bd34f' },
  { id: 'radiant', color: '#ffe08a' },
  { id: 'neutral', color: '#f2ede4' },
]

const CIRCLE_SIDES = 128
const DIRECTION_STEP = 5
const MIN_FREE_SIZE = 0.25

const radians = (degrees: number) => (degrees * Math.PI) / 180

/** A point of an area on the map, from its distance to the area's place in cells. */
function at(area: Area, grid: Grid, along: number, across: number): Point {
  const pitch = cellPitch(grid)
  const angle = radians(area.shape === 'square' ? 0 : area.direction)
  return {
    x: area.x + (along * Math.cos(angle) - across * Math.sin(angle)) * pitch.width,
    y: area.y + (along * Math.sin(angle) + across * Math.cos(angle)) * pitch.height,
  }
}

export function areaOutline(area: Area, grid: Grid): Point[] {
  const { shape, size, width } = area
  const points: Record<Shape, () => [number, number][]> = {
    circle: () => Array.from({ length: CIRCLE_SIDES }, (_, index) => {
      const angle = (index / CIRCLE_SIDES) * 2 * Math.PI
      return [size * Math.cos(angle), size * Math.sin(angle)]
    }),
    cone: () => [[0, 0], [size, -size / 2], [size, size / 2]],
    square: () => [[-size / 2, -size / 2], [size / 2, -size / 2], [size / 2, size / 2], [-size / 2, size / 2]],
    line: () => [[0, -width / 2], [size, -width / 2], [size, width / 2], [0, width / 2]],
  }
  return points[shape]().map(([along, across]) => at(area, grid, along, across))
}

/** Where to grab an area to change its size and direction. */
export function areaHandle(area: Area, grid: Grid): Point {
  return area.shape === 'square' ? at(area, grid, area.size / 2, area.size / 2) : at(area, grid, area.size, 0)
}

/** Where an area lands: on centers, corners and sides of cells. A square covers whole cells. */
export function snapPlace(point: Point, { shape, size }: AreaStyle, grid: Grid): Point {
  if (grid.type === 'none') {
    return point
  }
  if (shape === 'square') {
    return snapTokenCenter(point, size, grid)
  }
  if (grid.type === 'square') {
    const snap = (value: number, offset: number, cell: number) => Math.round((value - offset) / cell * 2) * cell / 2 + offset
    return { x: snap(point.x, grid.offsetX, grid.cellWidth), y: snap(point.y, grid.offsetY, grid.cellHeight) }
  }
  const center = cellCenter(grid, cellAt(grid, point))
  const corner = nearestCorner(grid, point)
  return Math.hypot(center.x - point.x, center.y - point.y) < Math.hypot(corner.x - point.x, corner.y - point.y) ? center : corner
}

/** The start of a new area. A square is drawn from corner to corner, all others from their place. */
export function snapStart(point: Point, style: AreaStyle, grid: Grid): Point {
  return style.shape === 'square' && grid.type !== 'none' ? nearestCorner(grid, point) : snapPlace(point, style, grid)
}

/** The area drawn from a start to a point. Sizes are whole cells and directions steps of 5°, unless it is free. */
export function drawnTo<T extends Area>(area: T, start: Point, point: Point, grid: Grid, free: boolean): T {
  const pitch = cellPitch(grid)
  const right = (point.x - start.x) / pitch.width
  const down = (point.y - start.y) / pitch.height
  const cells = (distance: number) => (free ? Math.max(MIN_FREE_SIZE, distance) : Math.max(1, Math.round(distance)))
  if (area.shape === 'square') {
    const size = cells(Math.max(Math.abs(right), Math.abs(down)))
    return {
      ...area,
      size,
      x: start.x + (right < 0 ? -1 : 1) * size / 2 * pitch.width,
      y: start.y + (down < 0 ? -1 : 1) * size / 2 * pitch.height,
    }
  }
  const angle = Math.atan2(down, right) * 180 / Math.PI
  // The handle of a circle stays at the pointer.
  const direction = free || area.shape === 'circle' ? angle : Math.round(angle / DIRECTION_STEP) * DIRECTION_STEP
  return { ...area, ...start, size: cells(Math.hypot(right, down)), direction }
}

/** The area with another size. A square keeps its top-left corner, so it stays on whole cells. */
export function withSize(area: Area, size: number, grid: Grid): Area {
  const growth = (size - area.size) / 2
  return { ...area, size, ...(area.shape === 'square' && at(area, grid, growth, growth)) }
}

/** The area under a point. A small one inside a large one comes first, so it can always be reached. */
export function areaAt(areas: Area[], point: Point, grid: Grid): Area | undefined {
  return areas
    .map(area => ({ area, outline: areaOutline(area, grid) }))
    .filter(({ outline }) => containsPoint(outline, point))
    .sort((a, b) => Math.abs(signedSize(a.outline)) - Math.abs(signedSize(b.outline)))[0]?.area
}

/** The size as numbers, such as "20" or "30 × 5". */
export function sizeLabel({ shape, size, width }: AreaStyle, format: (cells: number) => string): string {
  return shape === 'line' ? `${format(size)} × ${format(width)}` : shape === 'square' ? `${format(size)} × ${format(size)}` : format(size)
}
