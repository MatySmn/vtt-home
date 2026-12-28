import { Container, Graphics } from 'pixi.js'
import { tokenFootprint } from '~/lib/grid'
import { prefersReducedMotion } from '~/lib/motion'
import type { Grid, Point, Token } from '~/lib/types'
import { themeColor } from '~/map/colors'
import { easeOut } from '~/map/motion'
import type { MapApi } from '~/plugin-api/types'

const APPEAR_MS = 420
const START_SCALE = 1.5
const RING_WIDTH_PX = 3.5
/** The ring and its glow grow with the token, up to this many times their smallest width. */
const MAX_GROWTH = 2.5
const TOKEN_SHARE = 0.05
// Strokes that get wider and paler add up to a glow, on a dark edge that shows on bright maps.
const GLOW = [{ spread: 4.5, alpha: 0.12 }, { spread: 3.5, alpha: 0.16 }, { spread: 2.5, alpha: 0.24 }]
const EDGE = { spread: 1.6, alpha: 0.75 }

/** The honey rings around the tokens that a plugin highlights. */
export function tokenHalos(map: MapApi) {
  const container = new Container()
  const halos = new Map<string, Graphics>()

  const remove = (tokenId: string) => {
    halos.get(tokenId)?.destroy()
    halos.delete(tokenId)
  }

  /** Closes in on the token, so everyone sees who is up. */
  const appear = (halo: Graphics) => {
    if (prefersReducedMotion()) {
      return
    }
    halo.alpha = 0
    map.animate(APPEAR_MS, (t) => {
      if (!halo.destroyed) {
        halo.alpha = Math.min(1, t * 2)
        halo.scale.set(START_SCALE + (1 - START_SCALE) * easeOut(t))
      }
    })
  }

  return {
    container,
    show(token: Token, center: Point, grid: Grid) {
      if (!map.highlightedTokens.has(token.id)) {
        remove(token.id)
        return
      }
      let halo = halos.get(token.id)
      if (!halo) {
        halo = new Graphics()
        halos.set(token.id, halo)
        container.addChild(halo)
        appear(halo)
      }
      const { width, height } = tokenFootprint(center, token.size, grid)
      const radius = Math.max(width, height) / 2
      const px = 1 / map.camera.scale
      const line = Math.min(Math.max(RING_WIDTH_PX * px, radius * TOKEN_SHARE), RING_WIDTH_PX * px * MAX_GROWTH)
      const honey = themeColor('saffron-300')
      halo.clear()
      // Only outside the token, so its picture stays clear.
      const ring = (inner: number, width: number, color: number, alpha: number) =>
        halo.circle(0, 0, radius + inner + width / 2).stroke({ width, color, alpha })
      GLOW.forEach(({ spread, alpha }) => ring(0, line * spread, honey, alpha))
      ring(0, line * EDGE.spread, 0x000000, EDGE.alpha)
      ring(line * (EDGE.spread - 1) / 2, line, honey, 1)
      halo.position.set(center.x, center.y)
    },
    move: (tokenId: string, { x, y }: Point) => halos.get(tokenId)?.position.set(x, y),
    remove,
  }
}
