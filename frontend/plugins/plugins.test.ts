import { describe, expect, it, vi } from 'vitest'
import { computed, reactive, ref, shallowRef } from 'vue'
import type { Locale, Messages, Plugin } from '~/plugin-api/types'
import { describeSettings } from '~/wiki/settings'
import de from '../i18n/locales/de.json'
import en from '../i18n/locales/en.json'

// Nuxt imports these automatically.
Object.entries({ computed, reactive, ref, shallowRef }).forEach(([name, value]) => vi.stubGlobal(name, value))

const modules = await Promise.all(Object.values(import.meta.glob<object>('./*/index.ts')).map(load => load()))
const plugins = modules.flatMap(module => Object.values(module) as Plugin[])
const readmes = import.meta.glob<string>('./*/README.md', { eager: true, import: 'default', query: '?raw' })

/** Looks a text up like the app does. Returns nothing for an unknown key. */
function textOf(plugin: Plugin, language: Locale, key: string): string | undefined {
  const messages: Messages = { ...{ de, en }[language], plugins: { [plugin.id]: plugin.messages?.[language] ?? {} } }
  const text = key.split('.').reduce<string | Messages | undefined>((value, part) => (typeof value === 'object' ? value[part] : undefined), messages)
  return typeof text === 'string' ? text : undefined
}

describe.each(plugins.map(plugin => [plugin.id, plugin] as const))('the plugin %s', (id, plugin) => {
  it('has all texts for the catalog and its settings in every language', () => {
    const keys = [
      plugin.name,
      plugin.description,
      plugin.about,
      ...(plugin.extensions ?? []).flatMap(({ name, description }) => [name, description]),
      ...(plugin.settings ?? []).flatMap(setting => [setting.label, setting.description ?? '', ...(setting.type === 'choice' ? setting.options.map(option => option.label) : [])]),
    ]
    for (const language of ['de', 'en'] as const) {
      expect(keys.filter(key => !textOf(plugin, language, key))).toEqual([])
    }
  })

  it('has its extensions behind a switch', () => {
    const switches = (plugin.settings ?? []).filter(setting => setting.type === 'boolean').map(setting => setting.key)
    expect((plugin.extensions ?? []).map(extension => extension.setting).filter(key => !switches.includes(key))).toEqual([])
  })

  // The README cannot show them by itself like the wiki does.
  it('lists its settings in the README as they are', () => {
    const groups = describeSettings(plugin, key => textOf(plugin, 'en', key) ?? key)
    const expected = groups.flatMap(group => group.settings.map(({ label, description, options }) =>
      `| ${label} | ${options.map(option => (option.isDefault ? `**${option.label}**` : option.label)).join(', ')} | ${description} |`))
    const rows = readmes[`./${id}/README.md`]?.split('\n').filter(line => /^\| (?!Setting |--)/.test(line))
    expect(rows).toEqual(expected)
  })
})
