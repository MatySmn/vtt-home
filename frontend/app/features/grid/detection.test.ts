import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Grid, Scene } from '~/lib/types'
import type { DetectedGrid } from './detect-grid'
import { detectNewSceneGrid, detectSceneGrid, searching } from './detection'
import { align, alignmentBox, saveAlignment, setGridVisible } from './grid-state'

const { put, live, settings } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  const live = { state: null as { campaign: { id: string }, scenes: Record<string, unknown> } | null }
  const settings = { detect: true }
  // Nuxt imports these automatically.
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('useLiveStore', () => live)
  vi.stubGlobal('usePlugins', () => ({ setting: () => settings.detect }))
  return { put: vi.fn(), live, settings }
})

vi.mock('~/lib/api', async original => ({ ...await original<object>(), api: { put } }))

const found: DetectedGrid = { type: 'hex-flat', cellWidth: 80, cellHeight: 70, offsetX: 5, offsetY: 6 }

/** The searches that were started, answered by the tests. */
let workers: { url: string, answer: (grid: DetectedGrid | null) => void, fail: () => void }[]

class FakeWorker {
  onmessage = (_: { data: DetectedGrid | null }) => {}
  onerror = () => {}
  terminate = () => {}
  postMessage(url: string) {
    workers.push({ url, answer: data => this.onmessage({ data }), fail: () => this.onerror() })
  }
}

function addScene(id = 'a'): Scene {
  const grid = { type: 'square', cellWidth: 100, cellHeight: 100, offsetX: 0, offsetY: 0, visible: true }
  live.state!.scenes[id] = { id, campaignId: 'c', grid }
  return scene(id)
}

function scene(id = 'a'): Scene {
  return live.state!.scenes[id] as Scene
}

const settle = () => new Promise(resolve => setTimeout(resolve))

beforeEach(() => {
  workers = []
  settings.detect = true
  live.state = { campaign: { id: 'c' }, scenes: {} }
  put.mockReset().mockResolvedValue(undefined)
  vi.stubGlobal('Worker', FakeWorker)
})

describe('detectSceneGrid', () => {
  it('aligns the grid with the one on the map and saves it', async () => {
    const search = detectSceneGrid(addScene())
    await settle()
    expect(workers[0]!.url).toBe('/files/c/a')
    expect(searching.value.has('a')).toBe(true)
    workers[0]!.answer(found)
    expect(await search).toBe(true)
    expect(searching.value.has('a')).toBe(false)
    expect(put).toHaveBeenCalledWith('/api/campaigns/c/scenes/a/grid', { ...found, visible: true })
  })

  it('leaves the grid as it is without a clear result', async () => {
    const search = detectSceneGrid(addScene())
    await settle()
    workers[0]!.answer(null)
    expect(await search).toBe(false)
    expect(put).not.toHaveBeenCalled()
  })

  it('keeps an alignment made during the search', async () => {
    const search = detectSceneGrid(addScene())
    await settle()
    align(scene(), { type: 'square', x: 10, y: 10, width: 150, height: 150 })
    saveAlignment()
    workers[0]!.answer(found)
    await search
    expect(scene().grid).toMatchObject({ type: 'square', cellWidth: 50 })
    alignmentBox.value = null
  })

  it('keeps an alignment that is not saved yet', async () => {
    const search = detectSceneGrid(addScene())
    await settle()
    align(scene(), { type: 'square', x: 10, y: 10, width: 150, height: 150 })
    workers[0]!.answer(found)
    await search
    expect(put).not.toHaveBeenCalled()
    saveAlignment()
    alignmentBox.value = null
  })

  it('keeps the grid hidden when it was hidden during the search', async () => {
    const search = detectSceneGrid(addScene())
    await settle()
    setGridVisible(scene(), false)
    workers[0]!.answer(found)
    await search
    expect(scene().grid).toEqual<Grid>({ ...found, visible: false })
  })

  it('ignores the result for a scene that was deleted', async () => {
    const search = detectSceneGrid(addScene())
    await settle()
    delete live.state!.scenes.a
    workers[0]!.answer(found)
    await search
    expect(put).not.toHaveBeenCalled()
  })

  it('searches one map after the other, also after a failed one', async () => {
    const first = detectSceneGrid(addScene('a'))
    const second = detectSceneGrid(addScene('b'))
    const failed = expect(first).rejects.toThrow('image_unreadable')
    await settle()
    expect(workers).toHaveLength(1)
    workers[0]!.fail()
    await failed
    await settle()
    workers[1]!.answer(found)
    expect(await second).toBe(true)
    expect(searching.value.size).toBe(0)
  })
})

describe('detectNewSceneGrid', () => {
  it('searches unless the campaign switched it off', async () => {
    settings.detect = false
    detectNewSceneGrid(addScene())
    await settle()
    expect(workers).toHaveLength(0)
    settings.detect = true
    detectNewSceneGrid(scene())
    await settle()
    expect(workers).toHaveLength(1)
    workers[0]!.answer(null)
    await settle()
  })

  it('takes over the grid on the map', async () => {
    detectNewSceneGrid(addScene())
    await settle()
    workers[0]!.answer(found)
    await settle()
    expect(scene().grid).toEqual<Grid>({ ...found, visible: true })
  })

  it('sets no grid if none is found', async () => {
    const { grid } = addScene()
    detectNewSceneGrid(scene())
    await settle()
    workers[0]!.answer(null)
    await settle()
    expect(put).toHaveBeenCalledWith('/api/campaigns/c/scenes/a/grid', { ...grid, type: 'none' })
  })

  it('keeps the grid chosen during the search if none is found', async () => {
    detectNewSceneGrid(addScene())
    await settle()
    align(scene(), { type: 'square', x: 10, y: 10, width: 150, height: 150 })
    saveAlignment()
    workers[0]!.answer(null)
    await settle()
    expect(scene().grid).toMatchObject({ type: 'square', cellWidth: 50 })
    alignmentBox.value = null
  })

  it('changes nothing if the map cannot be searched', async () => {
    detectNewSceneGrid(addScene())
    await settle()
    workers[0]!.fail()
    await settle()
    expect(put).not.toHaveBeenCalled()
  })

  it('waits for no settings of another campaign', async () => {
    detectNewSceneGrid({ ...addScene(), campaignId: 'other' })
    await settle()
    expect(workers).toHaveLength(0)
  })
})
