import { cellCorners, cellPitch, cellsWithin } from '~/lib/cells'
import { isHexagonal, snapTokenCenter, tokenOutline } from '~/lib/grid'
import type { Grid, Point, Token } from '~/lib/types'

/** A cell counts from half covered on. Rounding must not drop cells that are covered by exactly half. */
const HALF = 0.5 - 1e-3

/** The size of a polygon in square pixels. Negative if its points run counterclockwise. */
export function signedSize(polygon: Point[]): number {
  return polygon.reduce((sum, from, index) => {
    const to = polygon[(index + 1) % polygon.length]!
    return sum + (from.x * to.y - to.x * from.y) / 2
  }, 0)
}

/** How much of a cell an outline covers, from 0 to 1. Cuts the outline off at each side of the cell. */
function coverage(outline: Point[], cell: Point[]): number {
  let rest = outline
  cell.forEach((from, index) => {
    const to = cell[(index + 1) % cell.length]!
    // Cells run clockwise on the map, so the inside is where this is positive.
    const side = (point: Point) => (to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x)
    rest = rest.flatMap((point, position) => {
      const previous = rest.at(position - 1)!
      const [before, now] = [side(previous), side(point)]
      const t = before / (before - now)
      const crossing = (before >= 0) === (now >= 0) ? [] : [{ x: previous.x + (point.x - previous.x) * t, y: previous.y + (point.y - previous.y) * t }]
      return now >= 0 ? [...crossing, point] : crossing
    })
  })
  return Math.abs(signedSize(rest) / signedSize(cell))
}

/** The cells a token covers. They lie where the token is, even if that is between the cells of the grid. */
function tokenCells(token: Token, grid: Grid): Point[][] {
  const count = Math.max(1, Math.round(token.size))
  if (isHexagonal(grid.type) && count > 1) {
    const snapped = snapTokenCenter(token, token.size, grid)
    return cellsWithin(grid, snapped, token.size / 2)
      .map(cell => cellCorners(grid, cell).map(({ x, y }) => ({ x: x + token.x - snapped.x, y: y + token.y - snapped.y })))
  }
  const size = token.size / count
  const pitch = cellPitch(grid)
  const fromCenter = (index: number) => (index - (count - 1) / 2) * size
  return Array.from({ length: count ** 2 }, (_, index) => tokenOutline({
    x: token.x + fromCenter(index % count) * pitch.width,
    y: token.y + fromCenter(Math.floor(index / count)) * pitch.height,
  }, size, grid))
}

/** Whether an outline on the map hits a token: it covers at least half of one of the token's cells. */
export function hitsToken(outline: Point[], token: Token, grid: Grid): boolean {
  return tokenCells(token, grid).some(cell => coverage(outline, cell) >= HALF)
}
