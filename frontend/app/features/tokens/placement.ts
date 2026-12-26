import { snapTokenCenter, snapWay } from '~/lib/grid'
import { tokensOfScene } from '~/lib/live-state'
import type { Point } from '~/lib/types'
import type { MapApi } from '~/plugin-api/types'
import { freePlaces } from './places'
import { inspected, placeTokens, tokenPreview } from './tokens'
import type { TokenPreview } from './tokens'

/** The library image placed by the next click on the map, if any. */
export const placingImageId = ref<string | null>(null)

/** How many tokens the next click places. More than one become a group. */
export const placingCount = ref(1)

export function startPlacing(imageId: string) {
  placingImageId.value = imageId
  placingCount.value = 1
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

/** Where new tokens land. A group is in reading order, so 1a stands at the top left. */
function landingPoints(map: MapApi, imageId: string, point: Point, altKey: boolean): Point[] {
  const count = countOf(imageId)
  if (count === 1 || !map.scene || !map.state) {
    return [landingPoint(map, point, 1, altKey)]
  }
  const { id, grid, mapWidth, mapHeight } = map.scene
  const rows = (place: Point) => Math.round(map.worldToScreen(place).y)
  return freePlaces(point, count, tokensOfScene(map.state, id), { width: mapWidth, height: mapHeight }, grid, isSnapping(map, altKey))
    .sort((a, b) => rows(a) - rows(b) || map.worldToScreen(a).x - map.worldToScreen(b).x)
}

/** How many tokens of an image are placed at once. The count belongs to the image that is being placed. */
function countOf(imageId: string): number {
  return placingImageId.value === imageId ? placingCount.value : 1
}

/** New tokens on their way to a point of the map. */
export function previewOf(map: MapApi, imageId: string, point: Point, altKey: boolean): TokenPreview {
  const [target, ...others] = landingPoints(map, imageId, point, altKey)
  return { imageId, size: 1, pointer: point, target: target!, others }
}

/** Places a library image as a token or as a group, and selects it. */
export async function placeImage(map: MapApi, imageId: string, point: Point, altKey = false) {
  if (!map.scene) {
    return
  }
  const numbered = map.setting('core.tokens', 'numbers') !== false
  const tokens = await placeTokens(map.campaignId, map.scene.id, imageId, landingPoints(map, imageId, point, altKey), numbered)
  if (tokens) {
    useEditorStore().selectedTokenIds = tokens.map(token => token.id)
  }
}
