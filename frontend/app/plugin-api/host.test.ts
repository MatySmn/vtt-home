import { describe, expect, it, vi } from 'vitest'
import { createPluginHost, isEnabled, settingValue, withPluginSettings } from './host'
import type { Feature, MapTool, Plugin } from './types'

function tool(id: string, order: number, shortcut?: string): MapTool {
  return { id, order, shortcut, icon: '', label: id }
}

function plugin(id: string, setup: Plugin['setup'] = () => {}): Plugin {
  return { id, name: id, icon: '', description: id, about: '', preview: '', setup }
}

describe('createPluginHost', () => {
  it('collects what plugins register, sorted by order and tagged with the plugin', () => {
    const example = plugin('example', ({ addTool, addPanel }) => {
      addTool(tool('late', 20))
      addTool(tool('early', 10))
      addPanel({ id: 'notes', order: 1, icon: '', label: 'notes', component: {} })
    })
    const host = createPluginHost([], [example], () => {})
    expect(host.tools.map(t => t.id)).toEqual(['early', 'late'])
    expect(host.panels.map(p => p.pluginId)).toEqual(['example'])
  })

  it('rejects duplicate ids and shortcuts', () => {
    const first = plugin('a', ({ addTool }) => addTool(tool('one', 1, 'X')))
    const sameId = plugin('b', ({ addTool }) => addTool(tool('one', 2)))
    const sameShortcut = plugin('c', ({ addTool }) => addTool(tool('two', 3, 'x')))
    expect(() => createPluginHost([first], [sameId], () => {})).toThrow('tool id')
    expect(() => createPluginHost([first], [sameShortcut], () => {})).toThrow('shortcut')
    expect(() => createPluginHost([first], [first], () => {})).toThrow('plugin id')
  })

  it('adds plugin translations under the plugin id', () => {
    const addMessages = vi.fn()
    createPluginHost([], [{ ...plugin('fog'), messages: { de: { tool: 'Nebel' } } }], addMessages)
    expect(addMessages).toHaveBeenCalledWith('de', { plugins: { fog: { tool: 'Nebel' } } })
  })
})

describe('plugin settings', () => {
  const grid: Feature = { ...plugin('core.grid'), settings: [{ key: 'showOnDisplay', type: 'boolean', label: '', default: true }] }
  const fog = plugin('fog')
  const host = createPluginHost([grid], [fog], () => {})

  it('keeps core features on and plugins off until a campaign adds them', () => {
    expect(isEnabled(host, {}, 'core.grid')).toBe(true)
    expect(isEnabled(host, {}, 'fog')).toBe(false)
    expect(isEnabled(host, withPluginSettings({}, 'fog', { enabled: true }), 'fog')).toBe(true)
    expect(isEnabled(host, {}, 'not-installed')).toBe(false)
  })

  it('falls back to the default value', () => {
    expect(settingValue(host, {}, 'core.grid', 'showOnDisplay')).toBe(true)
    const changed = withPluginSettings({}, 'core.grid', { values: { showOnDisplay: false } })
    expect(settingValue(host, changed, 'core.grid', 'showOnDisplay')).toBe(false)
  })

  it('falls back to the default for an option that no longer exists', () => {
    const options = [{ value: 'top', label: '' }, { value: 'bottom', label: '' }]
    const bar: Plugin = { ...plugin('bar'), settings: [{ key: 'edge', type: 'choice', label: '', options, default: 'top' }] }
    const withBar = createPluginHost([], [bar], () => {})
    const edge = (value: string) => settingValue(withBar, withPluginSettings({}, 'bar', { values: { edge: value } }), 'bar', 'edge')
    expect([edge('bottom'), edge('left')]).toEqual(['bottom', 'top'])
  })

  it('keeps the settings of a removed plugin for when it is added again', () => {
    const removed = withPluginSettings(withPluginSettings({}, 'fog', { enabled: true, values: { soft: true } }), 'fog', { enabled: false })
    expect(isEnabled(host, removed, 'fog')).toBe(false)
    const added = withPluginSettings(removed, 'fog', { enabled: true })
    expect([isEnabled(host, added, 'fog'), settingValue(host, added, 'fog', 'soft')]).toEqual([true, true])
  })

  it('changes one value without losing the others', () => {
    const settings = withPluginSettings({}, 'fog', { enabled: true, values: { soft: true } })
    expect(withPluginSettings(settings, 'fog', { values: { dark: false } }).plugins?.fog).toEqual({
      enabled: true,
      values: { soft: true, dark: false },
    })
  })
})
