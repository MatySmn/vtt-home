import type { Point } from '~/lib/types'
import type { MapApi, MapPointer, MapTool, PointerDrag } from '~/plugin-api/types'
import { areaAt, areaHandle, drawnTo, snapPlace, snapStart } from './areas'
import type { Area } from './areas'
import { areasOn, draft, hoveredId, placing, PLUGIN_ID, removeArea, reset, saveArea, selectedId, setNextStyle, stepBack, styleOfNext } from './areas-state'
import AreasPanel from './AreasPanel.vue'
import { areasIcon } from './icons'

export const AREA_TOOL_ID = PLUGIN_ID

const GRAB_DISTANCE_PX = 14
/** A press that moves less than this is a click. */
const CLICK_TOLERANCE_PX = 4

/** The map takes the hover away before each press. This is the area whose handle showed until then. */
let hoveredBeforePress: string | null = null
/** Whether a key has ended the drag, although the mouse is still pressed. */
let isDragOver = false

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const isClick = (from: MapPointer, to: MapPointer) => distance(from.screen, to.screen) <= CLICK_TOLERANCE_PX

/** The area whose handle shows and is close to the pointer. */
function grabbedByHandle(pointer: MapPointer, map: MapApi, hovered: string | null): Area | undefined {
  const { grid } = map.scene!
  return areasOn(map).find(area => area.id === (selectedId.value ?? hovered)
    && distance(map.worldToScreen(areaHandle(area, grid)), pointer.screen) <= GRAB_DISTANCE_PX)
}

/** The next area, hanging on the pointer. */
function waitingArea(pointer: MapPointer, map: MapApi): Area {
  const style = styleOfNext()
  // Browsers only offer randomUUID with HTTPS, but not every group has it at home.
  const id = crypto.getRandomValues(new Uint32Array(4)).join('-')
  return { ...style, id, ...(pointer.altKey ? pointer.world : snapPlace(pointer.world, style, map.scene!.grid)) }
}

function dragWith(area: (pointer: MapPointer) => Area, end: (pointer: MapPointer) => void): PointerDrag {
  isDragOver = false
  return {
    move: (p) => {
      if (!isDragOver) {
        draft.value = { area: area(p), waiting: false }
      }
    },
    end: (p) => {
      draft.value = null
      if (!isDragOver) {
        end(p)
      }
    },
    cancel: () => (draft.value = null),
  }
}

function resize(area: Area, pointer: MapPointer, map: MapApi): PointerDrag {
  const { grid } = map.scene!
  const handle = areaHandle(area, grid)
  // A square grows from the corner across, everything else from its place.
  const start = area.shape === 'square' ? { x: 2 * area.x - handle.x, y: 2 * area.y - handle.y } : { x: area.x, y: area.y }
  const resized = (p: MapPointer) => drawnTo(area, start, p.world, grid, p.altKey || grid.type === 'none')
  return dragWith(resized, (p) => {
    if (!isClick(pointer, p)) {
      saveArea(map, resized(p))
    }
  })
}

function move(area: Area, pointer: MapPointer, map: MapApi): PointerDrag {
  const { grid } = map.scene!
  const moved = (p: MapPointer) => {
    const place = { x: area.x + p.world.x - pointer.world.x, y: area.y + p.world.y - pointer.world.y }
    return { ...area, ...(p.altKey ? place : snapPlace(place, area, grid)) }
  }
  return dragWith(moved, (p) => {
    selectedId.value = area.id
    if (!isClick(pointer, p)) {
      saveArea(map, moved(p))
    }
  })
}

/** Dragging draws an area, a click places one of the size in the panel. Then it can be edited. */
function draw(pointer: MapPointer, map: MapApi): PointerDrag {
  const { grid } = map.scene!
  const waiting = waitingArea(pointer, map)
  const start = pointer.altKey ? pointer.world : snapStart(pointer.world, waiting, grid)
  draft.value = { area: waiting, waiting: false }
  const drawn = (p: MapPointer) => (isClick(pointer, p) ? waiting : drawnTo(waiting, start, p.world, grid, p.altKey || grid.type === 'none'))
  return dragWith(drawn, (p) => {
    const area = drawn(p)
    setNextStyle(area.shape === 'circle' ? { size: area.size } : { size: area.size, direction: area.direction })
    saveArea(map, area)
    placing.value = false
    selectedId.value = area.id
  })
}

function onPointerDown(pointer: MapPointer, map: MapApi): PointerDrag | void {
  if (!map.scene) {
    return
  }
  if (placing.value) {
    return draw(pointer, map)
  }
  const grabbed = grabbedByHandle(pointer, map, hoveredBeforePress)
  if (grabbed) {
    selectedId.value = grabbed.id
    return resize(grabbed, pointer, map)
  }
  const area = areaAt(areasOn(map), pointer.world, map.scene.grid)
  if (area) {
    return move(area, pointer, map)
  }
  selectedId.value = null
}

function onHover(pointer: MapPointer | null, map: MapApi) {
  if (!pointer || !map.scene) {
    draft.value = null
    hoveredBeforePress = hoveredId.value
    hoveredId.value = null
    return
  }
  if (placing.value) {
    draft.value = { area: waitingArea(pointer, map), waiting: true }
    return
  }
  hoveredId.value = (grabbedByHandle(pointer, map, hoveredId.value) ?? areaAt(areasOn(map), pointer.world, map.scene.grid))?.id ?? null
}

function onKeyDown(event: KeyboardEvent, map: MapApi): boolean {
  if ((event.key === 'Delete' || event.key === 'Backspace') && selectedId.value) {
    isDragOver = true
    draft.value = null
    removeArea(map, selectedId.value)
    return true
  }
  if (event.key === 'Escape') {
    isDragOver = true
    stepBack()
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
    const area = map.scene && !placing.value ? areaAt(areasOn(map), pointer.world, map.scene.grid) : undefined
    reset()
    selectedId.value = area?.id ?? null
  },
  onKeyDown,
}
