import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Grid, PluginData, Point, Scene } from '~/lib/types'
import type { MapApi, MapPointer } from '~/plugin-api/types'
import { areaTool } from './area-tool'
import { areasOn, draft, hoveredId, placing, reset, selectedId, startPlacing } from './areas-state'

const { editor, saved } = await vi.hoisted(async () => {
  const { reactive, ref, shallowRef } = await import('vue')
  const editor = { toolId: 'areas' }
  // Nuxt imports these automatically.
  Object.entries({ reactive, ref, shallowRef, useEditorStore: () => editor }).forEach(([name, value]) => vi.stubGlobal(name, value))
  return { editor, saved: new Map<string | null, object>() }
})

vi.mock('~/lib/plugin-data', () => ({ savePluginData: (_: string, { sceneId, data }: PluginData) => saved.set(sceneId, data) }))

const grid: Grid = { type: 'square', cellWidth: 100, cellHeight: 100, offsetX: 0, offsetY: 0, visible: true }
const scene = { id: 's', grid } as Scene
const map = {
  campaignId: 'c',
  scene,
  state: { scenes: { s: scene } },
  sceneData: () => saved.get('s'),
  campaignData: () => saved.get(null),
  worldToScreen: (point: Point) => point,
} as unknown as MapApi

function pointer(x: number, y: number, altKey = false): MapPointer {
  return { world: { x, y }, screen: { x, y }, altKey, shiftKey: false, multiKey: false, touch: false }
}

/** Presses the mouse and lets go of it at the second point. Returns whether the tool used it. */
function drag(from: [number, number], to = from): boolean {
  // The map takes the hover away before each press.
  areaTool.onHover!(null, map)
  const used = areaTool.onPointerDown!(pointer(...from), map)
  used?.move(pointer(...to))
  used?.end(pointer(...to))
  return Boolean(used)
}

/** Places a circle with a radius of one cell. */
function placeCircle(x: number, y: number): string {
  startPlacing('circle')
  drag([x, y], [x + 100, y])
  return selectedId.value!
}

const press = (key: string) => areaTool.onKeyDown!({ key } as KeyboardEvent, map)

beforeEach(() => {
  saved.clear()
  reset()
  editor.toolId = 'areas'
})

describe('without a shape', () => {
  it('places nothing and leaves the map to be moved', () => {
    areaTool.onHover!(pointer(300, 300), map)
    expect(draft.value).toBeNull()
    expect(drag([300, 300])).toBe(false)
    expect(areasOn(map)).toEqual([])
  })

  it('selects and moves areas, and deselects them next to them', () => {
    const id = placeCircle(300, 300)
    expect(drag([600, 600])).toBe(false)
    expect(selectedId.value).toBeNull()
    expect(drag([320, 300], [520, 300])).toBe(true)
    expect(selectedId.value).toBe(id)
    expect(areasOn(map)).toMatchObject([{ id, x: 500, y: 300 }])
  })

  it('selects the area under a right click', () => {
    const id = placeCircle(300, 300)
    reset()
    areaTool.onContextMenu!(pointer(300, 300), map)
    expect(selectedId.value).toBe(id)
  })
})

describe('the handle', () => {
  it('can be grabbed as soon as it shows under the mouse', () => {
    const id = placeCircle(300, 300)
    reset()
    areaTool.onHover!(pointer(320, 300), map)
    areaTool.onHover!(pointer(405, 300), map)
    expect(hoveredId.value).toBe(id)
    expect(drag([405, 300], [600, 300])).toBe(true)
    expect(areasOn(map)).toMatchObject([{ id, x: 300, size: 3 }])
  })

  it('is out of reach once the mouse has left the area', () => {
    placeCircle(300, 300)
    reset()
    areaTool.onHover!(pointer(320, 300), map)
    areaTool.onHover!(null, map)
    expect(hoveredId.value).toBeNull()
    expect(drag([405, 300], [600, 300])).toBe(false)
  })

  it('belongs to the selected area, even if another one lies under the mouse', () => {
    const small = placeCircle(300, 300)
    startPlacing('circle')
    drag([200, 300], [400, 300])
    const large = selectedId.value
    areaTool.onHover!(pointer(320, 300), map)
    expect(hoveredId.value).toBe(small)
    drag([400, 300], [500, 300])
    expect(areasOn(map)).toMatchObject([{ id: small, size: 1 }, { id: large, size: 3 }])
  })

  it('keeps the size when it is only clicked', () => {
    startPlacing('circle')
    const drawing = areaTool.onPointerDown!(pointer(300, 300, true), map)!
    drawing.end(pointer(550, 300, true))
    expect(areasOn(map)).toMatchObject([{ size: 2.5 }])
    drag([550, 300], [552, 300])
    expect(areasOn(map)).toMatchObject([{ size: 2.5 }])
  })
})

describe('with a shape', () => {
  it('works without HTTPS, where browsers leave out randomUUID', () => {
    const original = crypto
    vi.stubGlobal('crypto', { getRandomValues: original.getRandomValues.bind(original) })
    const ids = [placeCircle(300, 300), placeCircle(600, 300)]
    vi.stubGlobal('crypto', original)
    expect(new Set(ids).size).toBe(2)
    expect(areasOn(map).map(area => area.id)).toEqual(ids)
  })

  it('places one area and then edits it', () => {
    startPlacing('circle')
    areaTool.onHover!(pointer(300, 300), map)
    expect(draft.value).toMatchObject({ waiting: true, area: { x: 300, y: 300 } })
    drag([300, 300])
    expect(placing.value).toBe(false)
    expect(areasOn(map).map(area => area.id)).toEqual([selectedId.value])
    drag([900, 900])
    expect(areasOn(map)).toHaveLength(1)
  })

  it('places an area on top of another one', () => {
    placeCircle(300, 300)
    placeCircle(300, 300)
    expect(areasOn(map)).toHaveLength(2)
  })

  it('puts the shape away with a right click', () => {
    placeCircle(300, 300)
    startPlacing('cone')
    areaTool.onContextMenu!(pointer(300, 300), map)
    expect([placing.value, selectedId.value, draft.value]).toEqual([false, null, null])
  })
})

describe('a key during a drag', () => {
  it('applies to the area that is moved, not to the one selected before', () => {
    const other = placeCircle(300, 300)
    placeCircle(700, 300)
    drag([300, 300])
    const moving = areaTool.onPointerDown!(pointer(700, 300), map)!
    moving.move(pointer(800, 300))
    press('Delete')
    moving.end(pointer(800, 300))
    expect(areasOn(map).map(area => area.id)).toEqual([other])
  })

  it('stops placing with Escape', () => {
    startPlacing('circle')
    const drawing = areaTool.onPointerDown!(pointer(300, 300), map)!
    drawing.move(pointer(400, 300))
    press('Escape')
    drawing.move(pointer(500, 300))
    expect(draft.value).toBeNull()
    drawing.end(pointer(500, 300))
    expect(areasOn(map)).toEqual([])
  })

  it('deletes the area for good', () => {
    placeCircle(300, 300)
    const resizing = areaTool.onPointerDown!(pointer(400, 300), map)!
    resizing.move(pointer(500, 300))
    press('Delete')
    expect(draft.value).toBeNull()
    resizing.end(pointer(600, 300))
    expect(areasOn(map)).toEqual([])
    placeCircle(300, 300)
    expect(areasOn(map)).toHaveLength(1)
  })
})

it('steps back with Escape: the shape, the selection, the tool', () => {
  placeCircle(300, 300)
  press('Escape')
  expect([selectedId.value, editor.toolId]).toEqual([null, 'areas'])
  startPlacing('line')
  press('Escape')
  expect([placing.value, editor.toolId]).toEqual([false, 'areas'])
  press('Escape')
  expect(editor.toolId).toBe('select')
})
