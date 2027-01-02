import type { Point } from '~/lib/types'
import type { MapApi, MapPointer, MapTool, PointerDrag } from '~/plugin-api/types'
import { areaAt, areaHandle, drawnTo, snapPlace, snapStart } from './areas'
import type { Area } from './areas'
import { areasOn, draft, hoveredId, PLUGIN_ID, removeArea, reset, saveArea, selectedId, setNextStyle, styleOfNext } from './areas-state'
import AreasPanel from './AreasPanel.vue'
import { areasIcon } from './icons'

export const AREA_TOOL_ID = PLUGIN_ID

const GRAB_DISTANCE_PX = 14
/** A press that moves less than this is a click. */
const CLICK_TOLERANCE_PX = 4

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/** The area whose handle shows and is close to the pointer. */
function grabbedByHandle(pointer: MapPointer, map: MapApi): Area | undefined {
  const { grid } = map.scene!
  return areasOn(map).find(area => (area.id === selectedId.value || area.id === hoveredId.value)
    && distance(map.worldToScreen(areaHandle(area, grid)), pointer.screen) <= GRAB_DISTANCE_PX)
}

/** The next area, hanging on the pointer. */
function waitingArea(pointer: MapPointer, map: MapApi): Area {
  const style = styleOfNext()
  return { ...style, id: crypto.randomUUID(), ...(pointer.altKey ? pointer.world : snapPlace(pointer.world, style, map.scene!.grid)) }
}

function dragWith(area: (pointer: MapPointer) => Area, end: (pointer: MapPointer) => void): PointerDrag {
  return {
    move: p => (draft.value = { area: area(p), waiting: false }),
    end: (p) => {
      draft.value = null
      end(p)
    },
    cancel: () => (draft.value = null),
  }
}

function resize(area: Area, map: MapApi): PointerDrag {
  const { grid } = map.scene!
  const handle = areaHandle(area, grid)
  // A square grows from the corner across, everything else from its place.
  const start = area.shape === 'square' ? { x: 2 * area.x - handle.x, y: 2 * area.y - handle.y } : { x: area.x, y: area.y }
  const resized = (p: MapPointer) => drawnTo(area, start, p.world, grid, p.altKey || grid.type === 'none')
  return dragWith(resized, p => saveArea(map, resized(p)))
}

function move(area: Area, pointer: MapPointer, map: MapApi): PointerDrag {
  const { grid } = map.scene!
  const moved = (p: MapPointer) => {
    const place = { x: area.x + p.world.x - pointer.world.x, y: area.y + p.world.y - pointer.world.y }
    return { ...area, ...(p.altKey ? place : snapPlace(place, area, grid)) }
  }
  return dragWith(moved, (p) => {
    selectedId.value = area.id
    if (distance(p.screen, pointer.screen) > CLICK_TOLERANCE_PX) {
      saveArea(map, moved(p))
    }
  })
}

/** Dragging draws an area, a click places one of the size in the panel. */
function draw(pointer: MapPointer, map: MapApi): PointerDrag {
  const { grid } = map.scene!
  const waiting = waitingArea(pointer, map)
  const start = pointer.altKey ? pointer.world : snapStart(pointer.world, waiting, grid)
  const wasSelected = selectedId.value !== null
  selectedId.value = null
  draft.value = wasSelected ? null : { area: waiting, waiting: false }
  const isClick = (p: MapPointer) => distance(p.screen, pointer.screen) <= CLICK_TOLERANCE_PX
  const drawn = (p: MapPointer) => drawnTo(waiting, start, p.world, grid, p.altKey || grid.type === 'none')
  return {
    move: (p) => {
      if (!isClick(p)) {
        draft.value = { area: drawn(p), waiting: false }
      }
    },
    end: (p) => {
      draft.value = null
      if (!isClick(p)) {
        const area = drawn(p)
        setNextStyle(area.shape === 'circle' ? { size: area.size } : { size: area.size, direction: area.direction })
        saveArea(map, area)
      }
      else if (!wasSelected) {
        saveArea(map, waiting)
      }
    },
    cancel: () => (draft.value = null),
  }
}

function onPointerDown(pointer: MapPointer, map: MapApi): PointerDrag | void {
  if (!map.scene) {
    return
  }
  const grabbed = grabbedByHandle(pointer, map)
  if (grabbed) {
    selectedId.value = grabbed.id
    return resize(grabbed, map)
  }
  const area = areaAt(areasOn(map), pointer.world, map.scene.grid)
  return area ? move(area, pointer, map) : draw(pointer, map)
}

function onHover(pointer: MapPointer | null, map: MapApi) {
  if (!pointer || !map.scene) {
    draft.value = null
    return
  }
  const area = grabbedByHandle(pointer, map) ?? areaAt(areasOn(map), pointer.world, map.scene.grid)
  hoveredId.value = area?.id ?? null
  draft.value = area || selectedId.value ? null : { area: waitingArea(pointer, map), waiting: true }
}

function onKeyDown(event: KeyboardEvent, map: MapApi): boolean {
  if ((event.key === 'Delete' || event.key === 'Backspace') && selectedId.value) {
    removeArea(map, selectedId.value)
    return true
  }
  if (event.key === 'Escape') {
    if (selectedId.value) {
      selectedId.value = null
    }
    else {
      useEditorStore().toolId = 'select'
    }
    return true
  }
  return false
}

export const areaTool: MapTool = {
  id: AREA_TOOL_ID,
  order: 40,
  icon: areasIcon,
  label: `plugins.${PLUGIN_ID}.name`,
  shortcut: 'F',
  panel: AreasPanel,
  onActivate: reset,
  onDeactivate: reset,
  // No ping here: holding still is part of placing exactly.
  onPointerDown,
  onHover,
  onContextMenu(pointer, map) {
    selectedId.value = map.scene ? areaAt(areasOn(map), pointer.world, map.scene.grid)?.id ?? null : null
    draft.value = null
  },
  onKeyDown,
}
