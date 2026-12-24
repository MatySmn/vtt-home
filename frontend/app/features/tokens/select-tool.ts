import { icons } from '~/lib/icons'
import { tokensOfScene } from '~/lib/live-state'
import { tokenFootprint } from '~/lib/grid'
import type { Point, Scene, Token } from '~/lib/types'
import { screenStepToWorld } from '~/map/camera'
import { contains } from '~/map/handles'
import type { MapApi, MapPointer, MapTool, PointerDrag } from '~/plugin-api/types'
import { ping } from '../ping/ping'
import { landingPoint, placeImage, placingImageId, stopPlacing } from './placement'
import TokenInspector from './TokenInspector.vue'
import { deleteToken, moveToken, tokenHudOpen, tokenPreview } from './tokens'

// A press must move this far before it becomes a drag, so clicks don't nudge tokens.
const DRAG_THRESHOLD_PX = 4
const ARROW_STEPS: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

function sceneTokens(map: MapApi): Token[] {
  return map.state && map.scene ? tokensOfScene(map.state, map.scene.id) : []
}

/** The topmost token under a map point. */
function tokenAt(map: MapApi, scene: Scene, point: Point): Token | undefined {
  return sceneTokens(map).findLast(token => contains(tokenFootprint(token, token.size, scene.grid), point))
}

/** Places the image where the pointer is released, so a pinch leaves no token behind. */
function placeOnRelease(imageId: string, map: MapApi): PointerDrag {
  return {
    exact: true,
    move: pointer => onHover(pointer, map),
    end(pointer) {
      placeImage(map, imageId, pointer.world, pointer.altKey)
      if (!pointer.shiftKey) {
        stopPlacing()
      }
    },
    cancel: () => (tokenPreview.value = null),
  }
}

/**
 * Dragging a token shows where it will land: the token waits half transparent
 * on the target cell while a lifted copy follows the pointer.
 */
function startDrag(pointer: MapPointer, map: MapApi): PointerDrag | void {
  const editor = useEditorStore()
  if (placingImageId.value) {
    return placeOnRelease(placingImageId.value, map)
  }
  const scene = map.scene
  const token = scene && tokenAt(map, scene, pointer.world)
  editor.selectedTokenId = token?.id ?? null
  tokenHudOpen.value = false
  if (!scene || !token) {
    return
  }
  const offsetX = token.x - pointer.world.x
  const offsetY = token.y - pointer.world.y
  let dragging = false
  const preview = (p: MapPointer) => {
    const center = { x: p.world.x + offsetX, y: p.world.y + offsetY }
    return {
      tokenId: token.id,
      imageId: token.imageId,
      size: token.size,
      origin: { x: token.x, y: token.y },
      pointer: center,
      target: landingPoint(map, center, token.size, p.altKey),
    }
  }
  return {
    move(p) {
      dragging ||= Math.hypot(p.screen.x - pointer.screen.x, p.screen.y - pointer.screen.y) > DRAG_THRESHOLD_PX
      if (dragging) {
        tokenPreview.value = preview(p)
      }
    },
    end(p) {
      tokenPreview.value = null
      if (dragging) {
        moveToken(map.campaignId, token, preview(p).target)
      }
      else {
        tokenHudOpen.value = true
      }
    },
    cancel: () => (tokenPreview.value = null),
  }
}

/** While placing from the library, the token follows the mouse before the click. */
function onHover(pointer: MapPointer | null, map: MapApi) {
  const imageId = placingImageId.value
  if (!imageId) {
    return
  }
  tokenPreview.value = pointer && {
    imageId,
    size: 1,
    pointer: pointer.world,
    target: landingPoint(map, pointer.world, 1, pointer.altKey),
  }
}

function onKeyDown(event: KeyboardEvent, map: MapApi): boolean {
  const editor = useEditorStore()
  if (event.key === 'Escape' && placingImageId.value) {
    stopPlacing()
    return true
  }
  const tokens = sceneTokens(map)
  const selected = tokens.find(token => token.id === editor.selectedTokenId)
  if (event.key === 'Tab') {
    return selectNext(tokens, selected, event.shiftKey ? -1 : 1)
  }
  if (!selected || !map.scene) {
    return false
  }
  const arrow = ARROW_STEPS[event.key]
  if (arrow) {
    const step = screenStepToWorld(arrow, map.scene.rotation)
    const { cellWidth, cellHeight } = map.scene.grid
    moveToken(map.campaignId, selected, { x: selected.x + step.x * cellWidth, y: selected.y + step.y * cellHeight })
    return true
  }
  if (event.key === 'Delete' || event.key === 'Backspace') {
    editor.selectedTokenId = null
    deleteToken(map.campaignId, selected)
    return true
  }
  if (event.key === 'Escape') {
    editor.selectedTokenId = null
    return true
  }
  return false
}

/** Tab walks through the tokens; past the last one it leaves the map as usual. */
function selectNext(tokens: Token[], selected: Token | undefined, direction: 1 | -1): boolean {
  const editor = useEditorStore()
  const index = selected ? tokens.indexOf(selected) + direction : direction === 1 ? 0 : tokens.length - 1
  const next = tokens[index]
  editor.selectedTokenId = next?.id ?? null
  tokenHudOpen.value = Boolean(next)
  return Boolean(next)
}

export const selectTool: MapTool = {
  id: 'select',
  order: 10,
  icon: icons.select,
  label: 'tools.select',
  shortcut: 'V',
  panel: TokenInspector,
  onPointerDown: startDrag,
  onLongPress: ping,
  onHover,
  onKeyDown,
  onDeactivate: () => {
    tokenPreview.value = null
    tokenHudOpen.value = false
    stopPlacing()
  },
}
