import { icons } from '~/lib/icons'
import { boxAround, boxFromCorners } from '~/lib/grid'
import type { GridBox } from '~/lib/grid'
import type { Point } from '~/lib/types'
import { screenStepToWorld } from '~/map/camera'
import { contains, grabbedCorner, oppositeCorner } from '~/map/handles'
import type { MapApi, MapPointer, MapTool, PointerDrag } from '~/plugin-api/types'
import { ping } from '../ping/ping'
import { alignmentBox, applyAlignment } from './grid-state'
import GridPanel from './GridPanel.vue'

export const GRID_TOOL_ID = 'grid'

// Below this size in screen pixels a drawn box counts as a click, not a box.
const MIN_DRAWN_BOX_PX = 12
const NUDGE_KEYS: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

/**
 * Corners resize the box, dragging inside moves it, and dragging anywhere else
 * draws a new box over the cells of the map.
 */
function startDrag(pointer: MapPointer, map: MapApi): PointerDrag | void {
  const box = alignmentBox.value
  if (!map.scene || !box) {
    return
  }
  const corner = grabbedCorner(map, box, pointer.screen)
  let next: (pointer: MapPointer) => GridBox
  if (corner >= 0) {
    const fixedCorner = oppositeCorner(box, corner)
    next = p => boxFromCorners(fixedCorner, p.world)
  }
  else if (contains(box, pointer.world)) {
    const offsetX = box.x - pointer.world.x
    const offsetY = box.y - pointer.world.y
    next = p => ({ ...box, x: p.world.x + offsetX, y: p.world.y + offsetY })
  }
  else {
    next = p => boxFromCorners(pointer.world, p.world)
  }
  const tooSmall = (candidate: GridBox) =>
    Math.min(candidate.width, candidate.height) * map.camera.scale < MIN_DRAWN_BOX_PX
  return {
    move: (p) => {
      const candidate = next(p)
      if (!tooSmall(candidate)) {
        alignmentBox.value = candidate
      }
    },
    end: (p) => {
      const candidate = next(p)
      alignmentBox.value = tooSmall(candidate) ? box : candidate
    },
    cancel: () => (alignmentBox.value = box),
  }
}

function onKeyDown(event: KeyboardEvent, map: MapApi): boolean {
  const box = alignmentBox.value
  const key = NUDGE_KEYS[event.key]
  if (box && key) {
    const nudge = screenStepToWorld(key, map.scene?.rotation ?? 0)
    const step = event.shiftKey ? 1 : 0.1
    alignmentBox.value = { ...box, x: box.x + nudge.x * step, y: box.y + nudge.y * step }
    return true
  }
  if (event.key === 'Enter') {
    applyAlignment(map)
    return true
  }
  if (event.key === 'Escape') {
    useEditorStore().toolId = 'select'
    return true
  }
  return false
}

export const gridTool: MapTool = {
  id: GRID_TOOL_ID,
  order: 20,
  icon: icons.grid,
  label: 'tools.grid',
  shortcut: 'G',
  panel: GridPanel,
  onActivate(map) {
    const scene = map.scene
    const center = map.screenToWorld({ x: map.viewport.width / 2, y: map.viewport.height / 2 })
    alignmentBox.value = scene ? boxAround(scene.grid, center) : null
  },
  onDeactivate: () => (alignmentBox.value = null),
  onPointerDown: startDrag,
  onLongPress: ping,
  onKeyDown,
}
