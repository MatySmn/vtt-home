import type { Grid, Point, Rect } from './types'

/** The alignment box spans this many cells in each direction. */
export const ALIGN_BOX_CELLS = 3

/** A box in map pixels over 3 × 3 cells, used to align the grid. */
export type GridBox = Rect

export function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor
}

/**
 * Snaps a token's center so the token covers whole cells. Tokens smaller than
 * a cell snap to steps of their own size.
 */
export function snapTokenCenter(center: Point, size: number, grid: Grid): Point {
  const snap = (value: number, offset: number, cell: number) => {
    const step = cell * Math.min(1, size)
    const half = (cell * size) / 2
    return Math.round((value - half - offset) / step) * step + offset + half
  }
  return { x: snap(center.x, grid.offsetX, grid.cellWidth), y: snap(center.y, grid.offsetY, grid.cellHeight) }
}

/** The area a token covers: size × size cells around its center. */
export function tokenFootprint(center: Point, size: number, grid: Grid): Rect {
  const width = size * grid.cellWidth
  const height = size * grid.cellHeight
  return { x: center.x - width / 2, y: center.y - height / 2, width, height }
}

export function gridFromBox(box: GridBox, visible: boolean): Grid {
  const cellWidth = box.width / ALIGN_BOX_CELLS
  const cellHeight = box.height / ALIGN_BOX_CELLS
  return {
    cellWidth,
    cellHeight,
    offsetX: positiveModulo(box.x, cellWidth),
    offsetY: positiveModulo(box.y, cellHeight),
    visible,
  }
}

/** The alignment box on the current grid, around a point of the map. */
export function boxAround(grid: Grid, point: Point): GridBox {
  const width = grid.cellWidth * ALIGN_BOX_CELLS
  const height = grid.cellHeight * ALIGN_BOX_CELLS
  const corner = (value: number, offset: number, cell: number, size: number) =>
    Math.round((value - size / 2 - offset) / cell) * cell + offset
  return {
    x: corner(point.x, grid.offsetX, grid.cellWidth, width),
    y: corner(point.y, grid.offsetY, grid.cellHeight, height),
    width,
    height,
  }
}

/** The box between two opposite corners, in any order. */
export function boxFromCorners(a: Point, b: Point): GridBox {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) }
}

/** The center of the part of the map that shows in an area, or of the whole map when none of it does. */
export function visibleCenter(map: Rect, area: Rect): Point {
  const left = Math.max(map.x, area.x)
  const top = Math.max(map.y, area.y)
  const right = Math.min(map.x + map.width, area.x + area.width)
  const bottom = Math.min(map.y + map.height, area.y + area.height)
  return right > left && bottom > top
    ? { x: (left + right) / 2, y: (top + bottom) / 2 }
    : { x: map.x + map.width / 2, y: map.y + map.height / 2 }
}
