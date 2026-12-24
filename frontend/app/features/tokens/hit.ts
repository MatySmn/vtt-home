import { tokenFootprint, tokenOutline } from '~/lib/grid'
import type { Grid, Point, Token } from '~/lib/types'
import { contains, containsPoint } from '~/map/handles'

/**
 * The topmost token under a map point. The image of a big token on hexagons
 * reaches past its cells, so its cells and the circle in its image count first
 * and the often empty corners of the image last.
 */
export function topmostTokenAt(tokens: Token[], point: Point, grid: Grid): Token | undefined {
  return tokens.findLast(token => isInCircle(token, point, grid) || containsPoint(tokenOutline(token, token.size, grid), point))
    ?? tokens.findLast(token => contains(tokenFootprint(token, token.size, grid), point))
}

function isInCircle(token: Token, point: Point, grid: Grid): boolean {
  const { width, height } = tokenFootprint(token, token.size, grid)
  return Math.hypot((point.x - token.x) / width, (point.y - token.y) / height) <= 0.5
}
