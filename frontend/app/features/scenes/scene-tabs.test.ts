import { beforeEach, expect, it, vi } from 'vitest'
import type { LiveState } from '~/lib/live-state'

const { stored } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  const stored = new Map<string, string>()
  // Nuxt imports this automatically.
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  })
  return { stored }
})

const { closeTab, openTab, sceneTabs, sceneToOpen } = await import('./scene-tabs')

let campaign = 0
beforeEach(() => {
  stored.clear()
  campaign++
})
const id = () => `campaign-${campaign}`

it('opens scenes as tabs and closes them', () => {
  openTab(id(), 'a')
  openTab(id(), 'b')
  openTab(id(), 'a')
  expect(sceneTabs(id()).value).toEqual(['a', 'b'])
  closeTab(id(), 'a')
  expect(sceneTabs(id()).value).toEqual(['b'])
})

it('remembers only the last scene while the tabs are hidden', () => {
  openTab(id(), 'a')
  openTab(id(), 'b')
  openTab(id(), 'c', false)
  expect(sceneTabs(id()).value).toEqual(['c'])
  openTab(id(), 'a')
  expect(sceneTabs(id()).value).toEqual(['c', 'a'])
})

const state = (ids: string[]) => ({
  campaign: { id: id(), liveSceneId: 'b' },
  scenes: Object.fromEntries(ids.map(scene => [scene, { id: scene, name: scene }])),
}) as unknown as LiveState

it('opens the live scene on the first visit', () => {
  expect(sceneToOpen(state(['a', 'b', 'c']))).toBe('b')
})

it('returns to the scene shown last', () => {
  for (const scene of ['a', 'b', 'c', 'b']) {
    openTab(id(), scene)
  }
  expect(sceneToOpen(state(['a', 'b', 'c']))).toBe('b')
  expect(sceneToOpen(state(['a', 'c']))).toBe('a')
  closeTab(id(), 'b')
  expect(sceneToOpen(state(['a', 'b', 'c']))).toBe('a')
  closeTab(id(), 'a')
  closeTab(id(), 'c')
  expect(sceneToOpen(state(['a', 'b', 'c']))).toBeUndefined()
})

it('does not take the last scene over to another campaign', () => {
  openTab(id(), 'a')
  openTab(id(), 'c')
  openTab('other', 'x')
  openTab('other', 'y')
  expect(sceneToOpen(state(['a', 'c']))).toBe('a')
})
