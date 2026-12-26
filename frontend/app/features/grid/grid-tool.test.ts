import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Grid, Scene } from '~/lib/types'
import type { MapApi, MapPointer, PointerDrag } from '~/plugin-api/types'
import { align, alignmentBox, followGrid, saveAlignment, setGridType, setGridVisible } from './grid-state'
import { gridTool } from './grid-tool'

const { put, live, toasts } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  const live = { state: { scenes: {} as Record<string, unknown> } }
  const toasts = { error: vi.fn() }
  // Nuxt imports these automatically.
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('useLiveStore', () => live)
  vi.stubGlobal('useToastsStore', () => toasts)
  return { put: vi.fn(), live, toasts }
})

vi.mock('~/lib/api', () => ({ api: { put }, campaignPath: (id: string) => `/campaigns/${id}` }))
vi.mock('./GridPanel.vue', () => ({ default: {} }))

const cell = 100
const viewport = { width: 1000, height: 1000 }
let map: MapApi

/** Stores a new scene object, like an event from the server does. */
function receiveScene(grid: Partial<Grid> = {}): Scene {
  const scene = {
    id: 'a',
    campaignId: 'c',
    mapWidth: 1000,
    mapHeight: 1000,
    rotation: 0,
    grid: { type: 'square', cellWidth: cell, cellHeight: cell, offsetX: 0, offsetY: 0, visible: true, ...grid },
  } as Scene
  live.state.scenes.a = scene
  return scene
}

function pointer(x: number, y: number): MapPointer {
  return { world: { x, y }, screen: { x, y }, altKey: false, shiftKey: false, multiKey: false, touch: false }
}

function press(x: number, y: number): PointerDrag {
  return gridTool.onPointerDown!(pointer(x, y), map) as PointerDrag
}

function nudge() {
  gridTool.onKeyDown!({ key: 'ArrowRight', shiftKey: true } as KeyboardEvent, map)
}

/** The grids sent to the server so far, in order. */
async function sent(): Promise<Grid[]> {
  await vi.advanceTimersByTimeAsync(0)
  return put.mock.calls.map(call => call[1])
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', { setTimeout })
  put.mockReset().mockResolvedValue(undefined)
  toasts.error.mockReset()
  receiveScene()
  map = {
    get scene() { return live.state.scenes.a },
    camera: { x: 0, y: 0, scale: 1, rotation: 0 },
    viewport,
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
    screenToWorld: point => point,
    worldToScreen: point => point,
  } as MapApi
  gridTool.onActivate!(map)
})

afterEach(() => {
  gridTool.onDeactivate!(map)
  vi.useRealTimers()
})

describe('dragging', () => {
  it('saves the grid as soon as the drag ends', async () => {
    const { x, y } = alignmentBox.value!
    const drag = press(x + 150, y + 150)
    drag.move(pointer(x + 170, y + 150))
    expect(await sent()).toEqual([])
    drag.end(pointer(x + 180, y + 160))
    expect(await sent()).toEqual([{ type: 'square', cellWidth: cell, cellHeight: cell, offsetX: 30, offsetY: 10, visible: true }])
  })

  it('ignores a click that moves a little', async () => {
    const before = { ...alignmentBox.value! }
    const drag = press(before.x + 150, before.y + 150)
    drag.move(pointer(before.x + 152, before.y + 150))
    drag.end(pointer(before.x + 152, before.y + 150))
    expect(alignmentBox.value).toEqual(before)
    expect(await sent()).toEqual([])
  })

  it('goes back when the drag is cancelled', () => {
    const before = { ...alignmentBox.value! }
    const drag = press(before.x, before.y)
    drag.move(pointer(before.x - 50, before.y - 50))
    drag.cancel()
    expect(alignmentBox.value).toEqual(before)
  })
})

describe('arrow keys', () => {
  it('save once after a pause', async () => {
    nudge()
    nudge()
    expect(await sent()).toEqual([])
    await vi.advanceTimersByTimeAsync(300)
    expect((await sent()).map(grid => grid.offsetX)).toEqual([2])
  })

  it('are saved when the tool closes before the pause', async () => {
    nudge()
    gridTool.onDeactivate!(map)
    expect((await sent()).map(grid => grid.offsetX)).toEqual([1])
  })
})

describe('showing the grid', () => {
  it('keeps an alignment that the server has not confirmed yet', async () => {
    nudge()
    // Another change of the scene arrives and still has the old grid.
    const scene = receiveScene()
    setGridVisible(scene, false)
    await vi.advanceTimersByTimeAsync(300)
    expect(await sent()).toEqual([{ type: 'square', cellWidth: cell, cellHeight: cell, offsetX: 1, offsetY: 0, visible: false }])
  })

  it('is not reverted by a later alignment', async () => {
    nudge()
    receiveScene({ visible: false })
    await vi.advanceTimersByTimeAsync(300)
    expect((await sent()).map(grid => grid.visible)).toEqual([false])
  })
})

describe('switching to hexagons', () => {
  it('saves right away and keeps an unsaved alignment and the visibility', async () => {
    const scene = receiveScene({ visible: false })
    nudge()
    setGridType(scene, 'hex-pointy')
    const [grid, ...others] = await sent()
    expect(others).toEqual([])
    expect(grid).toMatchObject({ type: 'hex-pointy', cellWidth: expect.closeTo(cell), visible: false })
    expect(alignmentBox.value!.type).toBe('hex-pointy')
    setGridType(map.scene!, 'square')
    expect((await sent()).at(-1)).toMatchObject({ type: 'square', offsetX: expect.closeTo(1), cellHeight: expect.closeTo(cell) })
  })

  it('in another window switches the box here', () => {
    followGrid(receiveScene({ type: 'hex-flat' }))
    expect(alignmentBox.value!.type).toBe('hex-flat')
  })

  it('goes back to squares when it is rejected', async () => {
    put.mockRejectedValueOnce(new Error('rejected'))
    setGridType(map.scene!, 'hex-flat')
    await sent()
    followGrid(map.scene!)
    expect(alignmentBox.value).toMatchObject({ type: 'square', width: 300 })
  })
})

describe('without a grid', () => {
  beforeEach(() => followGrid(receiveScene({ type: 'none', offsetX: 30 })))

  it('dragging pans the map and arrow keys change nothing', async () => {
    const { x, y } = alignmentBox.value!
    expect(press(x, y)).toBeUndefined()
    expect(press(x + 150, y + 150)).toBeUndefined()
    nudge()
    await vi.advanceTimersByTimeAsync(300)
    expect(await sent()).toEqual([])
  })

  it('choosing squares brings back the previous ones', async () => {
    setGridType(map.scene!, 'square')
    expect(await sent()).toEqual([{ type: 'square', cellWidth: cell, cellHeight: cell, offsetX: 30, offsetY: 0, visible: true }])
  })
})

describe('a grid changed in another window', () => {
  it('is kept when only the visibility changes here', async () => {
    const scene = receiveScene({ cellWidth: 50 })
    setGridVisible(scene, false)
    expect(await sent()).toEqual([{ type: 'square', cellWidth: 50, cellHeight: cell, offsetX: 0, offsetY: 0, visible: false }])
  })

  it('moves the box along, unless there is an unsaved alignment', async () => {
    followGrid(receiveScene({ cellWidth: 50 }))
    expect(alignmentBox.value!.width).toBe(150)
    nudge()
    followGrid(receiveScene({ cellWidth: 80 }))
    expect(alignmentBox.value!.width).toBe(150)
  })
})

describe('saving', () => {
  it('does not send a half-typed size after the arrow keys', async () => {
    nudge()
    align(map.scene!, { ...alignmentBox.value!, width: 3 })
    await vi.advanceTimersByTimeAsync(300)
    expect(await sent()).toEqual([])
    align(map.scene!, { ...alignmentBox.value!, width: 360 })
    saveAlignment()
    expect((await sent()).map(grid => grid.cellWidth)).toEqual([120])
  })


  it('waits for the previous save, so the last one wins', async () => {
    let finish = () => {}
    put.mockReturnValueOnce(new Promise<void>(resolve => (finish = resolve)))
    setGridVisible(map.scene!, false)
    setGridVisible(map.scene!, true)
    expect((await sent()).map(grid => grid.visible)).toEqual([false])
    finish()
    expect((await sent()).map(grid => grid.visible)).toEqual([false, true])
  })

  it('undoes a rejected change in the current scene and keeps saving', async () => {
    put.mockRejectedValueOnce(new Error('rejected'))
    setGridVisible(map.scene!, false)
    const scene = receiveScene({ visible: false })
    await sent()
    expect(scene.grid.visible).toBe(true)
    expect(toasts.error).toHaveBeenCalledOnce()
    setGridVisible(scene, false)
    expect(await sent()).toHaveLength(2)
  })
})
