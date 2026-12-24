import { snapTokenCenter } from '~/lib/grid'
import type { Point } from '~/lib/types'
import type { MapApi } from '~/plugin-api/types'
import { placeToken, tokenPreview } from './tokens'

/** The library image placed by the next click on the map, if any. */
export const placingImageId = ref<string | null>(null)

export function startPlacing(imageId: string) {
  placingImageId.value = imageId
  useEditorStore().toolId = 'select'
}

export function stopPlacing() {
  placingImageId.value = null
  tokenPreview.value = null
}

/** Where a token lands: snapped to the grid if the campaign snaps, with Alt doing the opposite. */
export function landingPoint(map: MapApi, point: Point, size: number, altKey: boolean): Point {
  const snapping = map.setting('core.tokens', 'snap') !== false
  return map.scene && snapping !== altKey ? snapTokenCenter(point, size, map.scene.grid) : point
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
