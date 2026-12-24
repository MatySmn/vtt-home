import type { Point } from '~/lib/types'
import { easeOut, lerpPoint } from '~/map/motion'
import type { MapApi } from '~/plugin-api/types'

const GLIDE_MS = 280

/** Lets tokens glide to a new position, so the players see who went where. */
export function tokenGlides(animate: MapApi['animate'], moved: (tokenId: string, place: Point) => void) {
  const places = new Map<string, { target: Point, now: Point }>()
  return {
    /** Where to draw a token right now. If its position is new, it sets off from where it was drawn last. */
    placeOf(tokenId: string, { x, y }: Point): Point {
      const last = places.get(tokenId)
      if (last?.target.x === x && last.target.y === y) {
        return last.now
      }
      const target = { x, y }
      const from = last?.now ?? target
      const place = { target, now: from }
      places.set(tokenId, place)
      if (last) {
        animate(GLIDE_MS, (t) => {
          // A newer move of the same token takes over.
          if (places.get(tokenId) === place) {
            place.now = lerpPoint(from, target, easeOut(t))
            moved(tokenId, place.now)
          }
        })
      }
      return from
    },
    forget: (tokenId: string) => places.delete(tokenId),
  }
}
