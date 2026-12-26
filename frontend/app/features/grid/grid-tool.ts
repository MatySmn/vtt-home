import { icons } from '~/lib/icons'
import { boxAround, visibleCenter } from '~/lib/grid'
import type { Point, Scene } from '~/lib/types'
import { screenStepToWorld } from '~/map/camera'
import { screenRect } from '~/map/handles'
import type { MapApi, MapPointer, MapTool, PointerDrag } from '~/plugin-api/types'
import { grabBox } from './grab'
import { align, alignmentBox, saveAlignment, saveAlignmentSoon } from './grid-state'
import GridPanel from './GridPanel.vue'

export const GRID_TOOL_ID = 'grid'

// A box smaller than this many screen pixels could not be grabbed again.
const MIN_BOX_PX = 12
// A press must move this far before it becomes a drag, so clicks don't shift the grid.
const DRAG_THRESHOLD_PX = 3
const NUDGE_KEYS: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

/** Drags a corner or the whole box and saves the grid at the end. Dragging anywhere else pans the map. */
function startDrag(pointer: MapPointer, map: MapApi): PointerDrag | void {
  const scene = map.scene
  const box = alignmentBox.value
  const grab = scene && box && grabBox(map, box, pointer)
  if (!grab) {
    return
  }
  // Otherwise the timer would save a position from the middle of this drag.
  saveAlignment()
  // The grabbed point keeps its distance to the pointer, so the box does not jump.
  const offsetX = grab.point.x - pointer.world.x
  const offsetY = grab.point.y - pointer.world.y
  let dragging = false
  const move = (p: MapPointer) => {
    dragging ||= Math.hypot(p.screen.x - pointer.screen.x, p.screen.y - pointer.screen.y) > DRAG_THRESHOLD_PX
    const next = grab.place({ x: p.world.x + offsetX, y: p.world.y + offsetY })
    if (dragging && Math.min(next.width, next.height) * map.camera.scale >= MIN_BOX_PX) {
      align(scene, next)
    }
  }
  return {
    move,
    end(p) {
      move(p)
      saveAlignment()
    },
    cancel: () => align(scene, box),
  }
}

/** The middle of the map as far as it shows between the floating panels. */
function startPoint(map: MapApi, scene: Scene): Point {
  const { insets, viewport } = map
  const clear = {
    x: insets.left,
    y: insets.top,
    width: viewport.width - insets.left - insets.right,
    height: viewport.height - insets.top - insets.bottom,
  }
  const shown = screenRect(map, { x: 0, y: 0, width: scene.mapWidth, height: scene.mapHeight })
  return map.screenToWorld(visibleCenter(shown, clear))
}

function onKeyDown(event: KeyboardEvent, map: MapApi): boolean {
  const box = alignmentBox.value
  const key = NUDGE_KEYS[event.key]
  if (map.scene && box && box.type !== 'none' && key) {
    const nudge = screenStepToWorld(key, map.scene.rotation)
    const step = event.shiftKey ? 1 : 0.1
    align(map.scene, { ...box, x: box.x + nudge.x * step, y: box.y + nudge.y * step })
    saveAlignmentSoon()
    return true
  }
  if (event.key === 'Enter' || event.key === 'Escape') {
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
    alignmentBox.value = scene ? boxAround(scene.grid, startPoint(map, scene)) : null
  },
  onDeactivate: () => {
    saveAlignment()
    alignmentBox.value = null
  },
  // No ping here: holding still is part of aligning exactly.
  onPointerDown: startDrag,
  onKeyDown,
}
