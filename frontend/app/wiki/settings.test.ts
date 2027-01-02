import { describe, expect, it } from 'vitest'
import type { Plugin } from '~/plugin-api/types'
import { describeSettings, settingsText } from './settings'

const plugin: Plugin = {
  id: 'fog',
  name: 'Fog',
  icon: '',
  description: '',
  about: '',
  preview: '',
  settings: [
    { key: 'rules', type: 'boolean', label: 'Rules', description: 'Uses rules.', default: false },
    { key: 'sight', type: 'choice', label: 'Sight', options: [{ value: 'near', label: 'Near' }, { value: 'far', label: 'Far' }], default: 'far', under: 'rules' },
    { key: 'soft', type: 'boolean', label: 'Soft edge', description: 'Blurs the edge.', default: true },
  ],
  setup: () => {},
}
const withExtension: Plugin = { ...plugin, extensions: [{ setting: 'rules', name: 'Rules', description: '' }] }
const t = (key: string) => key
const labels = (of: Plugin) => describeSettings(of, t).map(group => [group.title, ...group.settings.map(setting => setting.label)])

describe('describeSettings', () => {
  it('puts the general settings first, then those of each extension', () => {
    expect(labels(withExtension)).toEqual([['settings.sections.general', 'Soft edge'], ['Rules', 'Rules', 'Sight']])
  })

  it('needs no headings without extensions', () => {
    expect(labels(plugin)).toEqual([['', 'Rules', 'Sight', 'Soft edge']])
    expect(labels({ ...plugin, settings: undefined })).toEqual([])
  })

  it('lists the options of switches and choices with the default', () => {
    const [{ settings } = { settings: [] }] = describeSettings(plugin, t)
    const options = settings.map(setting => setting.options.map(({ label, isDefault }) => (isDefault ? `${label}!` : label)))
    expect(options).toEqual([['wiki.on', 'wiki.off!'], ['Near', 'Far!'], ['wiki.on!', 'wiki.off']])
  })
})

describe('settingsText', () => {
  it('contains names, descriptions and options for the search', () => {
    expect(settingsText(withExtension, t)).toBe('Soft edge: Blurs the edge. wiki.on, wiki.off. Rules: Uses rules. wiki.on, wiki.off. Sight:  Near, Far.')
  })
})
