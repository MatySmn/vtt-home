import { beforeEach, describe, expect, it, vi } from 'vitest'
import { isOutdated, savePluginData } from './plugin-data'
import type { PluginData } from './types'

const { put, live, toasts } = vi.hoisted(() => {
  const live = { state: { campaign: { id: 'c' }, pluginData: {} as Record<string, unknown> } }
  const toasts = { error: vi.fn() }
  // Nuxt imports these automatically.
  vi.stubGlobal('useLiveStore', () => live)
  vi.stubGlobal('useToastsStore', () => toasts)
  return { put: vi.fn(), live, toasts }
})

vi.mock('./api', () => ({ api: { put }, campaignPath: (id: string) => `/campaigns/${id}` }))

const item = (value: number, sceneId: string | null = 's'): PluginData => ({ pluginId: 'example', sceneId, data: { value } })
const shown = () => live.state.pluginData['example/s']
const settled = () => new Promise(resolve => setTimeout(resolve))

/** Answers to the requests, in the order they were sent. */
let answers: { ok: () => void, fail: () => void }[]

beforeEach(() => {
  live.state = { campaign: { id: 'c' }, pluginData: {} }
  toasts.error.mockReset()
  answers = []
  put.mockReset().mockImplementation(() => new Promise<void>((resolve, reject) => {
    answers.push({ ok: resolve, fail: () => reject(new Error('offline')) })
  }))
})

describe('savePluginData', () => {
  it('saves for a scene or for the whole campaign', async () => {
    savePluginData('c', item(1))
    savePluginData('c', item(2, null))
    expect(put.mock.calls).toEqual([
      ['/campaigns/c/scenes/s/plugins/example/data', { value: 1 }],
      ['/campaigns/c/plugins/example/data', { value: 2 }],
    ])
    answers.forEach(({ ok }) => ok())
    await settled()
  })

  it('shows every change at once, but sends only the last one after the running request', async () => {
    savePluginData('c', item(1))
    savePluginData('c', item(2))
    savePluginData('c', item(3))
    expect(shown()).toEqual(item(3))
    expect(put).toHaveBeenCalledTimes(1)
    answers[0]!.ok()
    await settled()
    expect(put.mock.calls.map(([, data]) => data)).toEqual([{ value: 1 }, { value: 3 }])
    answers[1]!.ok()
    await settled()
  })

  it('goes back to what the server has when saving fails', async () => {
    savePluginData('c', item(1))
    savePluginData('c', item(2))
    answers[0]!.ok()
    await settled()
    answers[1]!.fail()
    await settled()
    expect(shown()).toEqual(item(1))
    expect(toasts.error).toHaveBeenCalledTimes(1)
  })

  it('removes data that could not be saved the first time', async () => {
    savePluginData('c', item(1))
    answers[0]!.fail()
    await settled()
    expect(shown()).toBeUndefined()
  })

  it('keeps campaigns apart when one is opened while the last one is still saving', async () => {
    savePluginData('c', item(1, null))
    live.state = { campaign: { id: 'other' }, pluginData: {} }
    expect(isOutdated({ type: 'pluginData.saved', data: item(5, null) })).toBe(false)
    savePluginData('other', item(2, null))
    expect(put.mock.calls.map(([path]) => path)).toEqual(['/campaigns/c/plugins/example/data', '/campaigns/other/plugins/example/data'])
    answers[0]!.fail()
    answers[1]!.ok()
    await settled()
    expect(live.state.pluginData).toEqual({ 'example/': item(2, null) })
  })

  it('ignores older data from the server until everything is saved', async () => {
    const event = { type: 'pluginData.saved' as const, data: item(1) }
    expect(isOutdated(event)).toBe(false)
    savePluginData('c', item(2))
    expect(isOutdated(event)).toBe(true)
    answers[0]!.ok()
    await settled()
    expect(isOutdated(event)).toBe(false)
  })
})
