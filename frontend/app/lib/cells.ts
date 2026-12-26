import type { Grid, GridType, Point, Rect, Size } from './types'

/** A cell by its number of steps in the two directions in which the grid repeats. */
export interface Cell {
  a: number
  b: number
}

/** The points are counted in units that make all centers and corners whole numbers, so equal corners compare equal. */
interface Shape {
  /** Units per cell width and height. */
  units: Size
  /** From one cell to the next. */
  a: Point
  b: Point
  /** Clockwise around the center. Opposite sides are half the list apart. */
  corners: Point[]
  /** The distance between neighboring cells in cell widths and heights. */
  pitch: Size
}

const HEX_PITCH = Math.sqrt(3) / 2

const SQUARE: Shape = {
  units: { width: 2, height: 2 },
  a: { x: 2, y: 0 },
  b: { x: 0, y: 2 },
  corners: [{ x: -1, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 }],
  pitch: { width: 1, height: 1 },
}

const SHAPES: Record<GridType, Shape> = {
  'none': SQUARE,
  'square': SQUARE,
  'hex-pointy': {
    units: { width: 2, height: 4 },
    a: { x: 2, y: 0 },
    b: { x: 1, y: 3 },
    corners: [{ x: 0, y: -2 }, { x: 1, y: -1 }, { x: 1, y: 1 }, { x: 0, y: 2 }, { x: -1, y: 1 }, { x: -1, y: -1 }],
    pitch: { width: 1, height: HEX_PITCH },
  },
  'hex-flat': {
    units: { width: 4, height: 2 },
    a: { x: 0, y: 2 },
    b: { x: 3, y: 1 },
    corners: [{ x: 2, y: 0 }, { x: 1, y: 1 }, { x: -1, y: 1 }, { x: -2, y: 0 }, { x: -1, y: -1 }, { x: 1, y: -1 }],
    pitch: { width: HEX_PITCH, height: 1 },
  },
}

/** The distance between the centers of neighboring cells. On a distorted map it differs by direction. */
export function cellPitch(grid: Pick<Grid, 'type' | 'cellWidth' | 'cellHeight'>): Size {
  const { pitch } = SHAPES[grid.type]
  return { width: grid.cellWidth * pitch.width, height: grid.cellHeight * pitch.height }
}

/** The cell size that gives a distance between neighboring cells. */
export function cellSizeForPitch(type: GridType, distance: Size): Size {
  const { pitch } = SHAPES[type]
  return { width: distance.width / pitch.width, height: distance.height / pitch.height }
}

function centerInUnits({ a, b }: Shape, cell: Cell): Point {
  return { x: cell.a * a.x + cell.b * b.x, y: cell.a * a.y + cell.b * b.y }
}

function fromUnits(grid: Grid, point: Point): Point {
  const { units } = SHAPES[grid.type]
  return {
    x: grid.offsetX + (point.x / units.width + 0.5) * grid.cellWidth,
    y: grid.offsetY + (point.y / units.height + 0.5) * grid.cellHeight,
  }
}

/** The steps to a point of the map, not rounded to a cell. */
function stepsTo(grid: Grid, point: Point): Cell {
  const { units, a, b } = SHAPES[grid.type]
  const x = ((point.x - grid.offsetX) / grid.cellWidth - 0.5) * units.width
  const y = ((point.y - grid.offsetY) / grid.cellHeight - 0.5) * units.height
  const determinant = a.x * b.y - a.y * b.x
  return { a: (x * b.y - y * b.x) / determinant, b: (a.x * y - a.y * x) / determinant }
}

export function cellCenter(grid: Grid, cell: Cell): Point {
  return fromUnits(grid, centerInUnits(SHAPES[grid.type], cell))
}

export function cellCorners(grid: Grid, cell: Cell): Point[] {
  const shape = SHAPES[grid.type]
  const center = centerInUnits(shape, cell)
  return shape.corners.map(corner => fromUnits(grid, { x: center.x + corner.x, y: center.y + corner.y }))
}

/** The distance between two points in cells. */
function cellDistance(grid: Grid, p: Point, q: Point): number {
  const pitch = cellPitch(grid)
  return Math.hypot((p.x - q.x) / pitch.width, (p.y - q.y) / pitch.height)
}

/** The closest item to a point. */
function closest<T>(grid: Grid, point: Point, items: T[], position: (item: T) => Point): T {
  return items.reduce((best, item) =>
    cellDistance(grid, position(item), point) < cellDistance(grid, position(best), point) ? item : best)
}

/** The cell that contains a point: the one with the closest center. */
export function cellAt(grid: Grid, point: Point): Cell {
  const steps = stepsTo(grid, point)
  const a = Math.floor(steps.a)
  const b = Math.floor(steps.b)
  return closest(grid, point, [{ a, b }, { a: a + 1, b }, { a, b: b + 1 }, { a: a + 1, b: b + 1 }], cell => cellCenter(grid, cell))
}

/** The closest point where cells meet. */
export function nearestCorner(grid: Grid, point: Point): Point {
  return closest(grid, point, cellCorners(grid, cellAt(grid, point)), corner => corner)
}

/** All cells that reach into an area, and some just outside of it. */
function cellsIn(grid: Grid, area: Rect): Cell[] {
  const right = area.x + area.width
  const bottom = area.y + area.height
  const steps = [area, { x: right, y: area.y }, { x: area.x, y: bottom }, { x: right, y: bottom }].map(corner => stepsTo(grid, corner))
  const range = (values: number[]) => [Math.floor(Math.min(...values)) - 1, Math.ceil(Math.max(...values)) + 1] as const
  const [firstA, lastA] = range(steps.map(step => step.a))
  const [firstB, lastB] = range(steps.map(step => step.b))
  const cells: Cell[] = []
  for (let b = firstB; b <= lastB; b++) {
    for (let a = firstA; a <= lastA; a++) {
      const center = cellCenter(grid, { a, b })
      if (center.x >= area.x - grid.cellWidth && center.x <= right + grid.cellWidth
        && center.y >= area.y - grid.cellHeight && center.y <= bottom + grid.cellHeight) {
        cells.push({ a, b })
      }
    }
  }
  return cells
}

/** The cells whose centers are at most this many cells away from a point. */
export function cellsWithin(grid: Grid, point: Point, distance: number): Cell[] {
  const { width, height } = cellPitch(grid)
  const area = { x: point.x - distance * width, y: point.y - distance * height, width: 2 * distance * width, height: 2 * distance * height }
  return cellsIn(grid, area).filter(cell => cellDistance(grid, cellCenter(grid, cell), point) <= distance + 1e-6)
}

/** The outline around a group of cells without gaps. */
export function outlineAround(grid: Grid, cells: Cell[]): Point[] {
  const shape = SHAPES[grid.type]
  const key = (point: Point) => `${point.x},${point.y}`
  // Neighbors share a side but run along it in opposite directions, so only the outer sides remain.
  const sides = new Map<string, { from: Point, to: Point }>()
  for (const cell of cells) {
    const center = centerInUnits(shape, cell)
    const corners = shape.corners.map(corner => ({ x: center.x + corner.x, y: center.y + corner.y }))
    corners.forEach((from, index) => {
      const to = corners[(index + 1) % corners.length]!
      if (!sides.delete(`${key(to)}>${key(from)}`)) {
        sides.set(`${key(from)}>${key(to)}`, { from, to })
      }
    })
  }
  const next = new Map([...sides.values()].map(side => [key(side.from), side.to]))
  const [first] = sides.values()
  const outline: Point[] = []
  for (let point = first?.from; point && outline.length < next.size; point = next.get(key(point))) {
    outline.push(fromUnits(grid, point))
  }
  return outline
}

/** The lines between the cells inside an area, each of them once. */
export function gridLines(grid: Grid, area: Rect): [Point, Point][] {
  if (grid.type === 'none') {
    return []
  }
  if (grid.type === 'square') {
    return squareLines(grid, area)
  }
  return cellsIn(grid, area).flatMap((cell) => {
    // The other three sides belong to the neighbors.
    const corners = cellCorners(grid, cell)
    return [0, 1, 2].flatMap((index) => {
      const line = clipLine(corners[index]!, corners[index + 1]!, area)
      return line ? [line] : []
    })
  })
}

function squareLines(grid: Grid, area: Rect): [Point, Point][] {
  const right = area.x + area.width
  const bottom = area.y + area.height
  const lines: [Point, Point][] = []
  for (let x = area.x + positiveModulo(grid.offsetX - area.x, grid.cellWidth); x <= right; x += grid.cellWidth) {
    lines.push([{ x, y: area.y }, { x, y: bottom }])
  }
  for (let y = area.y + positiveModulo(grid.offsetY - area.y, grid.cellHeight); y <= bottom; y += grid.cellHeight) {
    lines.push([{ x: area.x, y }, { x: right, y }])
  }
  return lines
}

/** The part of a line inside an area, or null if there is none. */
function clipLine(from: Point, to: Point, area: Rect): [Point, Point] | null {
  let start = 0
  let end = 1
  for (const [origin, delta, min, max] of [
    [from.x, to.x - from.x, area.x, area.x + area.width],
    [from.y, to.y - from.y, area.y, area.y + area.height],
  ] as const) {
    if (delta === 0) {
      if (origin < min || origin > max) {
        return null
      }
      continue
    }
    const enter = ((delta > 0 ? min : max) - origin) / delta
    const leave = ((delta > 0 ? max : min) - origin) / delta
    start = Math.max(start, enter)
    end = Math.min(end, leave)
  }
  const at = (t: number) => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t })
  return start < end ? [at(start), at(end)] : null
}

export function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor
}
