import { describe, expect, it } from 'vitest'
import de from './locales/de.json'
import en from './locales/en.json'

function keysOf(messages: object, prefix = ''): string[] {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === 'object' ? keysOf(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  )
}

function valuesOf(messages: object): unknown[] {
  return Object.values(messages).flatMap(value => (typeof value === 'object' ? valuesOf(value) : [value]))
}

const pluginTexts = import.meta.glob<object>('../plugins/*/locales/*.json', { eager: true, import: 'default' })

describe('translations', () => {
  it('have the same keys in every language', () => {
    expect(keysOf(de).sort()).toEqual(keysOf(en).sort())
    for (const [path, texts] of Object.entries(pluginTexts)) {
      expect(keysOf(texts).sort(), path).toEqual(keysOf(pluginTexts[path.replace(/\w+\.json$/, 'en.json')]!).sort())
    }
  })

  it('have no empty texts', () => {
    for (const value of [en, de, ...Object.values(pluginTexts)].flatMap(valuesOf)) {
      expect(typeof value === 'string' && value.trim().length > 0).toBe(true)
    }
  })
})
