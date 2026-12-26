import { cellCenter, cellPitch, cellsWithin } from '~/lib/cells'
import type { Grid, Point, Size, Token } from '~/lib/types'

/** Farther out nobody would look for the tokens of a group. */
const MAX_DISTANCE = 40

/**
 * Free cells for a group of tokens around a point, the closest ones. Without
 * snapping, the group stands just as close, but starts at the point itself.
 * If the map has no room left, the rest stands on the point.
 */
export function freePlaces(point: Point, count: number, tokens: Pick<Token, 'x' | 'y' | 'size'>[], map: Size, grid: Grid, snapping: boolean): Point[] {
  const cells: Grid = snapping && grid.type !== 'none'
    ? grid
    : { ...grid, offsetX: point.x - grid.cellWidth / 2, offsetY: point.y - grid.cellHeight / 2 }
  const isFree = (place: Point) =>
    place.x >= 0 && place.y >= 0 && place.x <= map.width && place.y <= map.height
    && !tokens.some(token => overlaps(place, token, grid))
  let places: Point[] = []
  // A circle with this radius has room for the group. It grows while others are in the way.
  for (let distance = Math.sqrt(count / Math.PI) + 1; places.length < count && distance < MAX_DISTANCE; distance *= 1.5) {
    places = cellsWithin(cells, point, distance).map(cell => cellCenter(cells, cell)).filter(isFree)
  }
  const away = (place: Point) => Math.hypot(place.x - point.x, place.y - point.y)
  places.sort((a, b) => away(a) - away(b))
  return Array.from({ length: count }, (_, index) => places[index] ?? point)
}

/** Whether a new token of one cell would cover a part of another one. */
function overlaps(place: Point, token: Pick<Token, 'x' | 'y' | 'size'>, grid: Grid): boolean {
  const pitch = cellPitch(grid)
  const x = Math.abs(place.x - token.x) / pitch.width
  const y = Math.abs(place.y - token.y) / pitch.height
  if (grid.type === 'square' || grid.type === 'none') {
    return Math.max(x, y) < (1 + token.size) / 2 - 0.01
  }
  // The cells next to a big token are closer than its size suggests, because hexagons interlock.
  return Math.hypot(x, y) < Math.max(0.99, token.size / 2 + 0.05)
}
