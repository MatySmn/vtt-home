import { cellAt, cellCenter, cellPitch, cellSizeForPitch, cellsWithin, nearestCorner, outlineAround, positiveModulo } from './cells'
import type { Cell } from './cells'
import type { Grid, GridType, Point, Rect, Size } from './types'

/**
 * A box in map pixels over a few cells, used to align the grid. All four
 * corners lie on crossings of the grid lines, which are easy to spot on a map.
 */
export interface GridBox extends Rect {
  type: GridType
}

interface BoxShape {
  /** The size of the box in cell widths and heights. */
  span: Size
  /** The center of the first cell from the box's top-left corner, in cell widths and heights. */
  firstCell: Point
  /** The first and last cell of each row, or of each column for flat hexagons. */
  rows: [number, number][]
}

/** Rows of hexagons reach into each other: the next one starts after three quarters of a cell. */
const HEX_ROW_DISTANCE = 0.75

// Rows of 4, 3 and 4 hexagons. They reach past the box, which runs from the
// tip of the first to the tip of the last one.
const HEX_ROWS: [number, number][] = [[0, 3], [0, 2], [-1, 2]]

const SQUARE_BOX: BoxShape = { span: { width: 3, height: 3 }, firstCell: { x: 0.5, y: 0.5 }, rows: [[0, 2], [0, 2], [0, 2]] }

const BOX_SHAPES: Record<GridType, BoxShape> = {
  'none': SQUARE_BOX,
  'square': SQUARE_BOX,
  'hex-pointy': { span: { width: 3, height: 2.5 }, firstCell: { x: 0, y: 0.5 }, rows: HEX_ROWS },
  'hex-flat': { span: { width: 2.5, height: 3 }, firstCell: { x: 0.5, y: 0 }, rows: HEX_ROWS },
}

export function isHexagonal(type: GridType): boolean {
  return type === 'hex-pointy' || type === 'hex-flat'
}

/** The other hexagon type once the map is turned by a quarter, otherwise the same type. */
export function turnedGridType(type: GridType, rotationDegrees: number): GridType {
  if (!isHexagonal(type) || rotationDegrees % 180 === 0) {
    return type
  }
  return type === 'hex-pointy' ? 'hex-flat' : 'hex-pointy'
}

/** On hexagons, tokens that are 2 or 4 cells wide stand on a corner, so they cover 3 or 12 whole cells. */
function standsOnCorner(size: number): boolean {
  return size >= 2 && Math.round(size) % 2 === 0
}

/**
 * Snaps a token's center so the token covers whole cells. Tokens smaller than
 * a square snap to steps of their own size. Without a grid, they stay where
 * they are.
 */
export function snapTokenCenter(center: Point, size: number, grid: Grid): Point {
  if (grid.type === 'none') {
    return center
  }
  if (isHexagonal(grid.type)) {
    return standsOnCorner(size) ? nearestCorner(grid, center) : cellCenter(grid, cellAt(grid, center))
  }
  const snap = (value: number, offset: number, cell: number) => {
    const step = cell * Math.min(1, size)
    const half = (cell * size) / 2
    return Math.round((value - half - offset) / step) * step + offset + half
  }
  return { x: snap(center.x, grid.offsetX, grid.cellWidth), y: snap(center.y, grid.offsetY, grid.cellHeight) }
}

/**
 * The way from one cell to another that is closest to the given one. Tokens of
 * any size that move by it stay snapped and keep their places side by side.
 */
export function snapWay(way: Point, grid: Grid): Point {
  const from = snapTokenCenter({ x: grid.offsetX, y: grid.offsetY }, 1, grid)
  const to = snapTokenCenter({ x: from.x + way.x, y: from.y + way.y }, 1, grid)
  return { x: to.x - from.x, y: to.y - from.y }
}

/** The area a token's image fills: size × size cells around its center, measured between neighboring cells. */
export function tokenFootprint(center: Point, size: number, grid: Grid): Rect {
  const pitch = cellPitch(grid)
  const width = size * pitch.width
  const height = size * pitch.height
  return { x: center.x - width / 2, y: center.y - height / 2, width, height }
}

/** The outline of the cells a token covers. A token that is not snapped takes the outline along. */
export function tokenOutline(center: Point, size: number, grid: Grid): Point[] {
  if (!isHexagonal(grid.type)) {
    const { x, y, width, height } = tokenFootprint(center, size, grid)
    return [{ x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }]
  }
  const snapped = snapTokenCenter(center, size, grid)
  const shrink = Math.min(1, size)
  return outlineAround(grid, cellsWithin(grid, snapped, Math.max(1, size) / 2))
    .map(point => ({ x: center.x + (point.x - snapped.x) * shrink, y: center.y + (point.y - snapped.y) * shrink }))
}

/**
 * The center of a token after one step to a neighboring cell. Hexagons have no
 * neighbor straight across their rows, so those steps alternate between the
 * two sides and the token stays in its column.
 */
export function stepTokenCenter(center: Point, step: Point, grid: Grid): Point {
  const { cellWidth, cellHeight } = grid
  const side = (value: number, offset: number, cell: number) =>
    positiveModulo(Math.round((value - offset - cell / 2) / (cell * HEX_ROW_DISTANCE)), 2) === 0 ? 0.5 : -0.5
  if (grid.type === 'hex-pointy' && step.y) {
    return {
      x: center.x + side(center.y, grid.offsetY, cellHeight) * cellWidth,
      y: center.y + step.y * cellHeight * HEX_ROW_DISTANCE,
    }
  }
  if (grid.type === 'hex-flat' && step.x) {
    return {
      x: center.x + step.x * cellWidth * HEX_ROW_DISTANCE,
      y: center.y + side(center.x, grid.offsetX, cellWidth) * cellHeight,
    }
  }
  return { x: center.x + step.x * cellWidth, y: center.y + step.y * cellHeight }
}

/** The grid that starts with the first cell of the box. */
function gridAtBox(box: GridBox, visible: boolean): Grid {
  const { span, firstCell } = BOX_SHAPES[box.type]
  const cellWidth = box.width / span.width
  const cellHeight = box.height / span.height
  return {
    type: box.type,
    cellWidth,
    cellHeight,
    offsetX: box.x + (firstCell.x - 0.5) * cellWidth,
    offsetY: box.y + (firstCell.y - 0.5) * cellHeight,
    visible,
  }
}

export function gridFromBox(box: GridBox, visible: boolean): Grid {
  const grid = gridAtBox(box, visible)
  // Rows of hexagons alternate, so the pattern repeats every second row.
  return {
    ...grid,
    offsetX: positiveModulo(grid.offsetX, grid.cellWidth * (grid.type === 'hex-flat' ? 2 * HEX_ROW_DISTANCE : 1)),
    offsetY: positiveModulo(grid.offsetY, grid.cellHeight * (grid.type === 'hex-pointy' ? 2 * HEX_ROW_DISTANCE : 1)),
  }
}

/** The grid of a box and the cells in the box. */
export function boxCells(box: GridBox): { grid: Grid, cells: Cell[] } {
  const cells = BOX_SHAPES[box.type].rows.flatMap(([first, last], b) =>
    Array.from({ length: last - first + 1 }, (_, index) => ({ a: first + index, b })))
  return { grid: gridAtBox(box, true), cells }
}

/** The outline of the cells in the box. Hexagons reach past the box itself. */
export function boxOutline(box: GridBox): Point[] {
  const { grid, cells } = boxCells(box)
  return outlineAround(grid, cells)
}

/** The size of one cell in the box. */
export function boxCellSize(box: GridBox): Size {
  const { cellWidth, cellHeight } = gridAtBox(box, true)
  return { width: cellWidth, height: cellHeight }
}

/** The box with cells of another size. Its top-left corner stays. */
export function withCellSize(box: GridBox, size: Partial<Size>): GridBox {
  const { span } = BOX_SHAPES[box.type]
  const { width, height } = { ...boxCellSize(box), ...size }
  return { ...box, width: width * span.width, height: height * span.height }
}

/** The box for another type of grid. The center and the distance between cells stay, so switching back restores it. */
export function withGridType(box: GridBox, type: GridType): GridBox {
  const { cellWidth, cellHeight } = gridAtBox(box, true)
  const size = cellSizeForPitch(type, cellPitch({ type: box.type, cellWidth, cellHeight }))
  const next = withCellSize({ ...box, type }, size)
  return { ...next, x: box.x + (box.width - next.width) / 2, y: box.y + (box.height - next.height) / 2 }
}

/** The alignment box on the current grid, around a point of the map. */
export function boxAround(grid: Grid, point: Point): GridBox {
  const { span, firstCell } = BOX_SHAPES[grid.type]
  const width = grid.cellWidth * span.width
  const height = grid.cellHeight * span.height
  const insetX = firstCell.x * grid.cellWidth
  const insetY = firstCell.y * grid.cellHeight
  const first = cellCenter(grid, cellAt(grid, { x: point.x - width / 2 + insetX, y: point.y - height / 2 + insetY }))
  return { type: grid.type, x: first.x - insetX, y: first.y - insetY, width, height }
}

/** The rectangle between two opposite corners, in any order. */
export function rectFromCorners(a: Point, b: Point): Rect {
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
