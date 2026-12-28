import { snapTokenCenter, snapWay } from '~/lib/grid'
import type { Point } from '~/lib/types'
import type { MapApi } from '~/plugin-api/types'
import { inspected, placeToken, tokenPreview } from './tokens'

/** The library image placed by the next click on the map, if any. */
export const placingImageId = ref<string | null>(null)

export function startPlacing(imageId: string) {
  placingImageId.value = imageId
  inspected.value = null
  useEditorStore().toolId = 'select'
}

export function stopPlacing() {
  placingImageId.value = null
  tokenPreview.value = null
}

/** Whether tokens snap to the grid: if the campaign wants it, with Alt doing the opposite. */
function isSnapping(map: MapApi, altKey: boolean): boolean {
  return (map.setting('core.tokens', 'snap') !== false) !== altKey
}

/** Where a token lands: snapped to the grid, unless snapping is off. */
export function landingPoint(map: MapApi, point: Point, size: number, altKey: boolean): Point {
  return map.scene && isSnapping(map, altKey) ? snapTokenCenter(point, size, map.scene.grid) : point
}

/** How far a selection moves: by whole cells, unless snapping is off. */
export function landingWay(map: MapApi, way: Point, altKey: boolean): Point {
  return map.scene && isSnapping(map, altKey) ? snapWay(way, map.scene.grid) : way
}

/** Places a library image as a token and selects it. */
export async function placeImage(map: MapApi, imageId: string, point: Point, altKey = false) {
  if (!map.scene) {
    return
  }
  const token = await placeToken(map.campaignId, map.scene.id, imageId, landingPoint(map, point, 1, altKey))
  if (token) {
    useEditorStore().selectedTokenId = token.id
  }
}
