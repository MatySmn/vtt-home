import { beforeEach, expect, it, vi } from 'vitest'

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

const { closeTab, openTab, sceneTabs } = await import('./scene-tabs')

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
