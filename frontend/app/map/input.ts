import type { MapPointer, PointerDrag } from '~/plugin-api/types'
import type { Point } from '~/lib/types'

export interface InputHandlers {
  pointer: (event: PointerEvent | MouseEvent) => MapPointer
  pointerDown: (pointer: MapPointer) => PointerDrag | void
  /** Returns whether holding the pointer still does something. */
  canLongPress: () => boolean
  longPress: (pointer: MapPointer) => void
  /** A press that may become a long press started (with its position) or ended (null). */
  pressing: (screen: Point | null) => void
  /** A press with the right button that did not move the map. */
  contextMenu: (pointer: MapPointer) => void
  hover: (pointer: MapPointer | null) => void
  pan: (dx: number, dy: number) => void
  zoomAt: (screenPoint: Point, factor: number) => void
}

export const LONG_PRESS_MS = 450
/** A press that moves less than this holds still. */
const PRESS_TOLERANCE_PX = 4
const MAX_ZOOM_DELTA = 25

type Gesture =
  | { kind: 'drag', drag: PointerDrag }
  | { kind: 'pan', last: Point }
  | { kind: 'menu', start: Point }
  | { kind: 'pinch' }

/**
 * Turns pointer, touch and wheel input on the map into tool drags, panning
 * and zooming. The middle and the right mouse button, the space key and two
 * fingers always pan or zoom, so tools can use the left button for drawing.
 */
export function attachInput(element: HTMLElement, handlers: InputHandlers): () => void {
  const touches = new Map<number, Point>()
  let gesture: Gesture | null = null
  let longPressTimer = 0
  let pressStart: Point | null = null
  let spaceHeld = false

  const position = (event: PointerEvent | MouseEvent): Point => {
    const rect = element.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  const cancelLongPress = () => {
    if (pressStart) {
      handlers.pressing(null)
    }
    clearTimeout(longPressTimer)
    pressStart = null
  }

  const startLongPress = (pointer: MapPointer) => {
    if (!handlers.canLongPress()) {
      return
    }
    pressStart = pointer.screen
    handlers.pressing(pointer.screen)
    longPressTimer = window.setTimeout(() => {
      cancelLongPress()
      if (gesture?.kind === 'drag') {
        gesture.drag.cancel()
      }
      gesture = null
      handlers.longPress(pointer)
    }, LONG_PRESS_MS)
  }

  const onPointerDown = (event: PointerEvent) => {
    element.setPointerCapture(event.pointerId)
    touches.set(event.pointerId, position(event))
    handlers.hover(null)
    if (touches.size === 2) {
      cancelLongPress()
      if (gesture?.kind === 'drag') {
        gesture.drag.cancel()
      }
      gesture = { kind: 'pinch' }
      return
    }
    if (touches.size > 1) {
      return
    }
    const pointer = handlers.pointer(event)
    const toolButton = event.button === 0 && !spaceHeld
    const drag = toolButton ? handlers.pointerDown(pointer) : undefined
    gesture = drag
      ? { kind: 'drag', drag }
      : event.button === 2 ? { kind: 'menu', start: pointer.screen } : { kind: 'pan', last: pointer.screen }
    if (toolButton && !drag?.exact) {
      startLongPress(pointer)
    }
  }

  const onPointerMove = (event: PointerEvent) => {
    if (!touches.has(event.pointerId)) {
      if (event.pointerType === 'mouse') {
        handlers.hover(handlers.pointer(event))
      }
      return
    }
    const previous = touches.get(event.pointerId)!
    const current = position(event)
    touches.set(event.pointerId, current)
    if (pressStart && Math.hypot(current.x - pressStart.x, current.y - pressStart.y) > PRESS_TOLERANCE_PX) {
      cancelLongPress()
    }
    if (gesture?.kind === 'menu' && Math.hypot(current.x - gesture.start.x, current.y - gesture.start.y) > PRESS_TOLERANCE_PX) {
      gesture = { kind: 'pan', last: gesture.start }
    }
    if (gesture?.kind === 'drag') {
      gesture.drag.move(handlers.pointer(event))
    }
    else if (gesture?.kind === 'pan') {
      handlers.pan(current.x - gesture.last.x, current.y - gesture.last.y)
      gesture.last = current
    }
    else if (gesture?.kind === 'pinch') {
      pinch(event.pointerId, previous, current)
    }
  }

  // Moves and zooms with the center and spread of the two fingers.
  const pinch = (movedId: number, previous: Point, current: Point) => {
    const other = [...touches.entries()].find(([id]) => id !== movedId)?.[1]
    if (!other) {
      return
    }
    const before = { x: (previous.x + other.x) / 2, y: (previous.y + other.y) / 2 }
    const after = { x: (current.x + other.x) / 2, y: (current.y + other.y) / 2 }
    const spreadBefore = Math.hypot(previous.x - other.x, previous.y - other.y)
    const spreadAfter = Math.hypot(current.x - other.x, current.y - other.y)
    handlers.pan(after.x - before.x, after.y - before.y)
    if (spreadBefore > 0) {
      handlers.zoomAt(after, spreadAfter / spreadBefore)
    }
  }

  // Lifting one of three fingers leaves two that can still pan and zoom.
  const remainingGesture = (): Gesture | null => touches.size >= 2 ? { kind: 'pinch' } : null

  const onPointerUp = (event: PointerEvent) => {
    if (!touches.delete(event.pointerId)) {
      return
    }
    cancelLongPress()
    if (gesture?.kind === 'drag') {
      gesture.drag.end(handlers.pointer(event))
    }
    else if (gesture?.kind === 'menu') {
      handlers.contextMenu(handlers.pointer(event))
    }
    gesture = remainingGesture()
  }

  const onPointerCancel = (event: PointerEvent) => {
    touches.delete(event.pointerId)
    cancelLongPress()
    if (gesture?.kind === 'drag') {
      gesture.drag.cancel()
    }
    gesture = remainingGesture()
  }

  const onWheel = (event: WheelEvent) => {
    event.preventDefault()
    // Do not read event.deltaMode: Firefox then reports lines instead of pixels.
    if (!event.ctrlKey) {
      handlers.pan(-event.deltaX, -event.deltaY)
      return
    }
    // Trackpad pinches arrive as wheel events with ctrlKey and small deltas.
    // The limit keeps Ctrl + mouse wheel, with its large deltas, from jumping.
    const delta = Math.max(-MAX_ZOOM_DELTA, Math.min(MAX_ZOOM_DELTA, event.deltaY))
    handlers.zoomAt(position(event), Math.exp(-delta * 0.01))
  }

  const onKey = (event: KeyboardEvent) => {
    if (event.code !== 'Space') {
      return
    }
    // The focus may have moved to an input since the press, so a release always counts.
    if (event.type === 'keyup') {
      spaceHeld = false
    }
    else if (!(event.target instanceof HTMLInputElement)) {
      spaceHeld = true
    }
  }
  // A key released in another window sends no keyup.
  const onBlur = () => (spaceHeld = false)
  const onLeave = () => handlers.hover(null)
  const preventMenu = (event: Event) => event.preventDefault()

  element.addEventListener('pointerdown', onPointerDown)
  element.addEventListener('pointermove', onPointerMove)
  element.addEventListener('pointerup', onPointerUp)
  element.addEventListener('pointercancel', onPointerCancel)
  element.addEventListener('pointerleave', onLeave)
  element.addEventListener('wheel', onWheel, { passive: false })
  element.addEventListener('contextmenu', preventMenu)
  window.addEventListener('keydown', onKey)
  window.addEventListener('keyup', onKey)
  window.addEventListener('blur', onBlur)
  return () => {
    cancelLongPress()
    element.removeEventListener('pointerdown', onPointerDown)
    element.removeEventListener('pointermove', onPointerMove)
    element.removeEventListener('pointerup', onPointerUp)
    element.removeEventListener('pointercancel', onPointerCancel)
    element.removeEventListener('pointerleave', onLeave)
    element.removeEventListener('wheel', onWheel)
    element.removeEventListener('contextmenu', preventMenu)
    window.removeEventListener('keydown', onKey)
    window.removeEventListener('keyup', onKey)
    window.removeEventListener('blur', onBlur)
  }
}
