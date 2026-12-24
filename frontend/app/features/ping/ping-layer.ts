import { Container, Graphics } from 'pixi.js'
import { prefersReducedMotion } from '~/lib/motion'
import type { Point } from '~/lib/types'
import { themeColor } from '~/map/colors'
import type { MapApi, MapLayer } from '~/plugin-api/types'

const DURATION_MS = 1800
const RING_COUNT = 3
const RING_DELAY = 0.18
const INK = 0x000000
// Sizes are in screen pixels on a game master's screen; large displays scale them up.
const REFERENCE_SCREEN_PX = 900

/** Bold expanding rings and a dot that mark a pinged point for a moment. */
export const pingLayer: MapLayer = {
  id: 'ping',
  order: 1000,
  views: ['gm', 'display'],
  space: 'screen',
  create(map: MapApi) {
    const container = new Container()
    const reducedMotion = prefersReducedMotion()

    const show = (point: Point) => {
      const graphics = new Graphics()
      container.addChild(graphics)
      const color = themeColor('saffron-300')
      const light = themeColor('saffron-50')
      map.animate(DURATION_MS, (t) => {
        graphics.clear()
        const { x, y } = map.worldToScreen(point)
        const scale = Math.max(1, Math.min(map.viewport.width, map.viewport.height) / REFERENCE_SCREEN_PX)
        for (let ring = 0; ring < (reducedMotion ? 1 : RING_COUNT); ring++) {
          const k = reducedMotion ? t : t * 1.4 - ring * RING_DELAY
          if (k <= 0 || k >= 1) {
            continue
          }
          const radius = (12 + (reducedMotion ? 60 : k * 84)) * scale
          const width = (6 * (1 - k) + 2) * scale
          // A dark halo under the colored ring, so the ping shows on bright and dark maps.
          graphics
            .circle(x, y, radius).stroke({ width: width + 4 * scale, color: INK, alpha: 0.55 * (1 - k) })
            .circle(x, y, radius).stroke({ width, color, alpha: 1 - k * 0.8 })
        }
        // The dot stays a little longer than the rings.
        const fade = Math.min(1, 2.5 * (1 - t))
        graphics
          .circle(x, y, 9 * scale).fill({ color, alpha: fade })
          .stroke({ width: 2.5 * scale, color: light, alpha: fade })
          .circle(x, y, 11.5 * scale).stroke({ width: 2 * scale, color: INK, alpha: 0.6 * fade })
        if (t === 1) {
          graphics.destroy()
        }
      })
    }

    const stop = useLiveStore().onPing((ping) => {
      if (ping.sceneId === map.scene?.id) {
        show(ping)
      }
    })
    return { container, destroy: stop }
  },
}
