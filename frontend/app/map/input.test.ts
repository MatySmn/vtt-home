import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MapPointer, PointerDrag } from '~/plugin-api/types'
import { attachInput, LONG_PRESS_MS } from './input'

class FakeInput {}

let element: EventTarget
let detach: () => void
const drag = { move: vi.fn(), end: vi.fn(), cancel: vi.fn() }
const handlers = {
  pointer: (event: MouseEvent): MapPointer => {
    const point = { x: event.clientX, y: event.clientY }
    return { screen: point, world: point, altKey: false, shiftKey: false, multiKey: false, touch: false }
  },
  pointerDown: vi.fn((): PointerDrag => drag),
  canLongPress: vi.fn(() => false),
  longPress: vi.fn(),
  pressing: vi.fn(),
  contextMenu: vi.fn(),
  hover: vi.fn(),
  pan: vi.fn(),
  zoomAt: vi.fn(),
}

function send(target: EventTarget, type: string, fields: object = {}) {
  const event = new Event(type)
  for (const [key, value] of Object.entries(fields)) {
    Object.defineProperty(event, key, { value })
  }
  target.dispatchEvent(event)
}

function touch(type: string, pointerId: number, clientX = 0, clientY = 0) {
  send(element, type, { pointerId, clientX, clientY, button: 0, pointerType: 'touch' })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('HTMLInputElement', FakeInput)
  element = Object.assign(new EventTarget(), {
    setPointerCapture: () => {},
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
  })
  detach = attachInput(element as HTMLElement, handlers)
})

afterEach(() => {
  detach()
  vi.unstubAllGlobals()
})

describe('wheel', () => {
  it('pans when scrolling', () => {
    send(element, 'wheel', { deltaX: 5, deltaY: 20, ctrlKey: false })
    expect(handlers.pan).toHaveBeenCalledWith(-5, -20)
    expect(handlers.zoomAt).not.toHaveBeenCalled()
  })

  it('zooms on a pinch and limits large steps', () => {
    send(element, 'wheel', { deltaX: 0, deltaY: -500, ctrlKey: true, clientX: 10, clientY: 20 })
    expect(handlers.zoomAt).toHaveBeenCalledWith({ x: 10, y: 20 }, Math.exp(0.25))
    expect(handlers.pan).not.toHaveBeenCalled()
  })
})

describe('touch', () => {
  it.each(['pointerup', 'pointercancel'])('keeps pinching with two of three fingers after %s', (release) => {
    touch('pointerdown', 1, 0, 0)
    touch('pointerdown', 2, 100, 0)
    touch('pointerdown', 3, 200, 0)
    touch(release, 3)
    touch('pointermove', 2, 200, 0)
    expect(handlers.pan).toHaveBeenCalledWith(50, 0)
    expect(handlers.zoomAt).toHaveBeenCalledWith({ x: 100, y: 0 }, 2)
  })

  it('stops when only one of two fingers is left', () => {
    touch('pointerdown', 1, 0, 0)
    touch('pointerdown', 2, 100, 0)
    touch('pointerup', 2)
    touch('pointermove', 1, 50, 0)
    expect(handlers.pan).not.toHaveBeenCalled()
  })
})

describe('right mouse button', () => {
  const mouse = (type: string, clientX: number, clientY: number) =>
    send(element, type, { pointerId: 1, clientX, clientY, button: 2, pointerType: 'mouse' })

  it('opens the menu after a click, even with a slightly unsteady hand', () => {
    mouse('pointerdown', 10, 10)
    mouse('pointermove', 12, 11)
    mouse('pointerup', 12, 11)
    expect(handlers.contextMenu).toHaveBeenCalledWith(expect.objectContaining({ screen: { x: 12, y: 11 } }))
    expect(handlers.pan).not.toHaveBeenCalled()
    expect(handlers.pointerDown).not.toHaveBeenCalled()
  })

  it('moves the map when dragged, without losing the first pixels', () => {
    mouse('pointerdown', 10, 10)
    mouse('pointermove', 40, 30)
    mouse('pointerup', 40, 30)
    expect(handlers.pan).toHaveBeenCalledWith(30, 20)
    expect(handlers.contextMenu).not.toHaveBeenCalled()
  })
})

describe('long press', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    Object.assign(window, { setTimeout })
    handlers.canLongPress.mockReturnValue(true)
  })

  afterEach(() => {
    vi.useRealTimers()
    handlers.canLongPress.mockReturnValue(false)
  })

  it('replaces a drag that holds still', () => {
    touch('pointerdown', 1)
    vi.advanceTimersByTime(LONG_PRESS_MS)
    expect(handlers.longPress).toHaveBeenCalled()
    expect(drag.cancel).toHaveBeenCalled()
  })

  it('does not interrupt an exact drag', () => {
    handlers.pointerDown.mockReturnValueOnce({ ...drag, exact: true })
    touch('pointerdown', 1)
    vi.advanceTimersByTime(LONG_PRESS_MS)
    expect(handlers.pressing).not.toHaveBeenCalled()
    expect(handlers.longPress).not.toHaveBeenCalled()
    touch('pointermove', 1, 5, 5)
    expect(drag.move).toHaveBeenCalled()
  })
})

describe('space key', () => {
  const press = () => touch('pointerdown', 1)

  it('pans instead of using the tool while held', () => {
    send(window, 'keydown', { code: 'Space' })
    press()
    expect(handlers.pointerDown).not.toHaveBeenCalled()
  })

  it('is released even when an input has the focus by then', () => {
    send(window, 'keydown', { code: 'Space' })
    send(window, 'keyup', { code: 'Space', target: new FakeInput() })
    press()
    expect(handlers.pointerDown).toHaveBeenCalled()
  })

  it('is released when the window loses the focus', () => {
    send(window, 'keydown', { code: 'Space' })
    send(window, 'blur')
    press()
    expect(handlers.pointerDown).toHaveBeenCalled()
  })

  it('is ignored while typing in an input', () => {
    send(window, 'keydown', { code: 'Space', target: new FakeInput() })
    press()
    expect(handlers.pointerDown).toHaveBeenCalled()
  })
})
