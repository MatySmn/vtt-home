import { icons } from '~/lib/icons'
import type { Frame } from '~/lib/types'
import { contains, grabbedCorner, oppositeCorner } from '~/map/handles'
import type { MapApi, MapPointer, MapTool, PointerDrag } from '~/plugin-api/types'
import { displayAspect, frameRect, resizeFromCorner } from './frame'
import { draggedFrame, saveFrame } from './frame-state'
import { ping } from '../ping/ping'
import FramePanel from './FramePanel.vue'

export const FRAME_TOOL_ID = 'frame'

/** Moves the frame, or resizes it from a corner. */
function startDrag(pointer: MapPointer, map: MapApi): PointerDrag | void {
  const scene = map.scene
  if (!scene) {
    return
  }
  const aspect = displayAspect(useLiveStore().displays)
  const rect = frameRect(scene.frame, aspect, scene.rotation)
  const corner = grabbedCorner(map, rect, pointer.screen)
  let next: (pointer: MapPointer) => Frame
  if (corner >= 0) {
    const fixedCorner = oppositeCorner(rect, corner)
    const minWidth = scene.grid.cellWidth * 2
    next = p => resizeFromCorner(fixedCorner, p.world, aspect, minWidth, scene.rotation)
  }
  else if (contains(rect, pointer.world)) {
    const offsetX = scene.frame.x - pointer.world.x
    const offsetY = scene.frame.y - pointer.world.y
    next = p => ({ x: p.world.x + offsetX, y: p.world.y + offsetY, width: scene.frame.width })
  }
  else {
    return
  }
  return {
    exact: corner >= 0,
    move: p => (draggedFrame.value = next(p)),
    end: (p) => {
      draggedFrame.value = null
      saveFrame(scene, next(p))
    },
    cancel: () => (draggedFrame.value = null),
  }
}

export const frameTool: MapTool = {
  id: FRAME_TOOL_ID,
  order: 30,
  icon: icons.monitor,
  label: 'tools.frame',
  shortcut: 'C',
  panel: FramePanel,
  onPointerDown: startDrag,
  onLongPress: ping,
  onDeactivate: () => (draggedFrame.value = null),
}
