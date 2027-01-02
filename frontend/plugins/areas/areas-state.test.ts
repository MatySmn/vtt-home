import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive, ref, shallowRef } from 'vue'
import type { LiveState } from '~/lib/live-state'
import type { PluginData, Scene } from '~/lib/types'
import type { Area } from './areas'

// Nuxt imports these automatically.
Object.entries({ reactive, ref, shallowRef }).forEach(([name, value]) => vi.stubGlobal(name, value))

/** By the ID of the scene, or an empty ID for the campaign. */
let saved: Record<string, object> = {}
vi.mock('~/lib/plugin-data', () => ({
  savePluginData: (_: string, { sceneId, data }: PluginData) => (saved[sceneId ?? ''] = data),
}))

const { areasOn, removeArea, saveArea, saveAreas } = await import('./areas-state')

const area = (id: string, hidden = false) => ({ id, hidden, x: 0, y: 0 }) as Area
const mapOf = (sceneId: string, isDisplay = false) => ({
  campaignId: 'c',
  scene: { id: sceneId } as Scene,
  state: { scenes: { cave: {}, town: {} } } as unknown as LiveState,
  sceneData: () => saved[sceneId],
  campaignData: () => (isDisplay ? undefined : saved['']),
})
const cave = mapOf('cave')
const ids = (areas: Area[]) => areas.map(({ id }) => id)

beforeEach(() => {
  saved = {}
})

describe('hidden areas', () => {
  it('stay out of what the shared display receives', () => {
    saveAreas(cave, [area('fire'), area('trap', true)])
    expect(saved.cave).toEqual({ areas: [area('fire')] })
    expect(ids(areasOn(cave))).toEqual(['fire', 'trap'])
    expect(ids(areasOn(mapOf('cave', true)))).toEqual(['fire'])
  })

  it('reach the shared display once they are shown', () => {
    saveArea(cave, area('trap', true))
    saveArea(cave, area('trap'))
    expect(areasOn(mapOf('cave', true))).toEqual([area('trap')])
    expect(areasOn(cave)).toEqual([area('trap')])
  })

  it('belong to one scene and disappear with it', () => {
    saveArea(mapOf('town'), area('ambush', true))
    saved[''] = { hidden: { ...(saved[''] as { hidden: object }).hidden, deleted: [area('old', true)] } }
    saveArea(cave, area('trap', true))
    removeArea(cave, 'trap')
    expect(saved['']).toEqual({ hidden: { town: [area('ambush', true)], cave: [] } })
  })
})
