import { boxOutline, rectFromCorners } from '~/lib/grid'
import type { GridBox } from '~/lib/grid'
import type { Point } from '~/lib/types'
import { containsPoint, corners, grabbedCorner, oppositeCorner } from '~/map/handles'
import type { MapApi, MapPointer } from '~/plugin-api/types'

export interface Grab {
  /** The point of the box that was grabbed. */
  point: Point
  /** The box after dragging that point somewhere else. */
  place: (point: Point) => GridBox
}

/** What a press on the map grabs: a corner, the whole box, or nothing, which pans the map. Without a grid there is no box. */
export function grabBox(map: MapApi, box: GridBox, pointer: MapPointer): Grab | null {
  if (box.type === 'none') {
    return null
  }
  const corner = grabbedCorner(map, box, pointer.screen)
  if (corner >= 0) {
    const fixed = oppositeCorner(box, corner)
    return { point: corners(box)[corner]!, place: point => ({ type: box.type, ...rectFromCorners(fixed, point) }) }
  }
  if (containsPoint(boxOutline(box), pointer.world)) {
    return { point: { x: box.x, y: box.y }, place: point => ({ ...box, ...point }) }
  }
  return null
}
