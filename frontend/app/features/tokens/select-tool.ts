import { icons } from '~/lib/icons'
import { tokensOfScene } from '~/lib/live-state'
import { rectFromCorners, stepTokenCenter } from '~/lib/grid'
import type { Point, Token } from '~/lib/types'
import { screenStepToWorld } from '~/map/camera'
import { contains } from '~/map/handles'
import type { MapApi, MapPointer, MapTool, PointerDrag } from '~/plugin-api/types'
import { ping } from '../ping/ping'
import { topmostTokenAt } from './hit'
import { landingPoint, landingWay, placeImage, placingImageId, previewOf, stopPlacing } from './placement'
import TokenCard from './TokenCard.vue'
import { deleteToken, inspected, moveToken, renumberTokens, selectionArea, tokenPreview } from './tokens'

// A press must move this far before it becomes a drag, so clicks don't nudge tokens.
const DRAG_THRESHOLD_PX = 4
const DOUBLE_CLICK_MS = 400
const ARROW_STEPS: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

let lastClick = { tokenId: '', time: 0 }

function sceneTokens(map: MapApi): Token[] {
  return map.state && map.scene ? tokensOfScene(map.state, map.scene.id) : []
}

function selectedTokens(map: MapApi): Token[] {
  const { selectedTokenIds } = useEditorStore()
  return sceneTokens(map).filter(token => selectedTokenIds.includes(token.id))
}

function tokenAt(map: MapApi, point: Point): Token | null | undefined {
  return map.scene && topmostTokenAt(sceneTokens(map), point, map.scene.grid)
}

function movedBy(point: Point, way: Point): Point {
  return { x: point.x + way.x, y: point.y + way.y }
}

/** Places the image where the pointer is released, so a pinch leaves no token behind. */
function placeOnRelease(imageId: string, map: MapApi): PointerDrag {
  return {
    exact: true,
    move: pointer => onHover(pointer, map),
    end(pointer) {
      void placeImage(map, imageId, pointer.world, pointer.altKey)
      if (!pointer.shiftKey) {
        stopPlacing()
      }
    },
    cancel: () => (tokenPreview.value = null),
  }
}

function movedFar(from: MapPointer, to: MapPointer): boolean {
  return Math.hypot(to.screen.x - from.screen.x, to.screen.y - from.screen.y) > DRAG_THRESHOLD_PX
}

/**
 * Draws a box that selects the tokens in it. With Ctrl or ⌘ they join the
 * selection, and a click adds the pressed token or takes it out.
 */
function startSelecting(start: MapPointer, map: MapApi, pressed?: string): PointerDrag {
  const editor = useEditorStore()
  const before = editor.selectedTokenIds
  const kept = start.multiKey ? before : []
  return {
    exact: start.multiKey,
    move(pointer) {
      if (selectionArea.value || movedFar(start, pointer)) {
        const area = rectFromCorners(start.world, pointer.world)
        const inside = sceneTokens(map).filter(token => contains(area, token)).map(token => token.id)
        selectionArea.value = area
        editor.selectedTokenIds = [...new Set([...kept, ...inside])]
      }
    },
    end() {
      if (!selectionArea.value) {
        const others = kept.filter(id => id !== pressed)
        editor.selectedTokenIds = pressed && others.length === kept.length ? [...kept, pressed] : others
      }
      selectionArea.value = null
    },
    cancel() {
      editor.selectedTokenIds = before
      selectionArea.value = null
    },
  }
}

/**
 * Dragging a token shows where it will land: the token waits half transparent
 * on the target cell while a lifted copy follows the pointer. A selected token
 * takes the rest of the selection along.
 */
function startDrag(pointer: MapPointer, map: MapApi): PointerDrag | void {
  const editor = useEditorStore()
  inspected.value = null
  if (placingImageId.value) {
    return placeOnRelease(placingImageId.value, map)
  }
  const token = tokenAt(map, pointer.world)
  // One finger on an empty spot moves the map, as touch screens have no wheel for it.
  if (pointer.multiKey || (!token && !pointer.touch)) {
    return startSelecting(pointer, map, token?.id)
  }
  if (!token || !editor.selectedTokenIds.includes(token.id)) {
    editor.selectedTokenId = token?.id ?? null
  }
  if (!token) {
    return
  }
  const moving = selectedTokens(map)
  const offsetX = token.x - pointer.world.x
  const offsetY = token.y - pointer.world.y
  let dragging = false
  const preview = (p: MapPointer) => {
    const center = { x: p.world.x + offsetX, y: p.world.y + offsetY }
    const free = { x: center.x - token.x, y: center.y - token.y }
    const way = moving.length > 1 ? landingWay(map, free, p.altKey) : free
    const moves = new Map(moving.map(other => [other.id, landingPoint(map, movedBy(other, way), other.size, p.altKey)]))
    return {
      imageId: token.imageId,
      size: token.size,
      origin: { x: token.x, y: token.y },
      pointer: center,
      target: moves.get(token.id)!,
      moves,
    }
  }
  return {
    move(p) {
      dragging ||= movedFar(pointer, p)
      if (dragging) {
        tokenPreview.value = preview(p)
      }
    },
    end(p) {
      tokenPreview.value = null
      if (dragging) {
        const { moves } = preview(p)
        moving.forEach(other => moveToken(map.campaignId, other, moves.get(other.id)!))
        return
      }
      editor.selectedTokenId = token.id
      const time = performance.now()
      if (lastClick.tokenId === token.id && time - lastClick.time < DOUBLE_CLICK_MS) {
        inspected.value = { tokenId: token.id, byKey: false }
      }
      lastClick = { tokenId: token.id, time }
    },
    cancel: () => (tokenPreview.value = null),
  }
}

/** Opens the options beside the clicked token: for the whole selection if it belongs to it. */
function onContextMenu(pointer: MapPointer, map: MapApi) {
  const editor = useEditorStore()
  const token = placingImageId.value ? null : tokenAt(map, pointer.world)
  if (token && !editor.selectedTokenIds.includes(token.id)) {
    editor.selectedTokenId = token.id
  }
  inspected.value = token ? { tokenId: token.id, byKey: false } : null
}

/** While placing from the library, the token follows the mouse before the click. */
function onHover(pointer: MapPointer | null, map: MapApi) {
  const imageId = placingImageId.value
  if (!imageId) {
    return
  }
  tokenPreview.value = pointer && previewOf(map, imageId, pointer.world, pointer.altKey)
}

function onKeyDown(event: KeyboardEvent, map: MapApi): boolean {
  const editor = useEditorStore()
  if (event.key === 'Escape' && placingImageId.value) {
    stopPlacing()
    return true
  }
  const tokens = sceneTokens(map)
  const selection = selectedTokens(map)
  const [selected] = selection
  if (event.key === 'Tab') {
    return selectNext(tokens, selected, event.shiftKey ? -1 : 1)
  }
  if (!selected || !map.scene) {
    return false
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'g') {
    void renumberTokens(map.campaignId, map.scene.id, selection, !event.shiftKey)
    return true
  }
  if (event.key === 'Enter') {
    inspected.value = { tokenId: selected.id, byKey: true }
    return true
  }
  const arrow = ARROW_STEPS[event.key]
  if (arrow) {
    // All go the same way. On hexagons a step up or down depends on the row, which would tear them apart.
    const next = stepTokenCenter(selected, screenStepToWorld(arrow, map.scene.rotation), map.scene.grid)
    const way = { x: next.x - selected.x, y: next.y - selected.y }
    selection.forEach(token => moveToken(map.campaignId, token, movedBy(token, way)))
    return true
  }
  if (event.key === 'Delete' || event.key === 'Backspace') {
    editor.selectedTokenId = null
    inspected.value = null
    selection.forEach(token => void deleteToken(map.campaignId, token))
    return true
  }
  if (event.key === 'Escape') {
    if (!inspected.value) {
      editor.selectedTokenId = null
    }
    inspected.value = null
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
  inspected.value = null
  return Boolean(next)
}

export const selectTool: MapTool = {
  id: 'select',
  order: 10,
  icon: icons.select,
  label: 'tools.select',
  shortcut: 'V',
  panel: TokenCard,
  onPointerDown: startDrag,
  onContextMenu,
  onLongPress: ping,
  onHover,
  onKeyDown,
  onDeactivate: () => {
    tokenPreview.value = null
    selectionArea.value = null
    inspected.value = null
    stopPlacing()
  },
}
