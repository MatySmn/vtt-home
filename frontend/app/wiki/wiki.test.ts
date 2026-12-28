import { describe, expect, it } from 'vitest'
import de from '../../i18n/locales/de.json'
import en from '../../i18n/locales/en.json'
import { CORE_PAGES, loadPages, PLUGIN_PAGES } from '.'

const LANGUAGES = { de, en }
const files = import.meta.glob<string>(['./*/*.md', '../../plugins/*/wiki/*.md'], { eager: true, import: 'default', query: '?raw' })
const pluginMessages = import.meta.glob<object>('../../plugins/*/locales/*.json', { eager: true, import: 'default' })

function textsOf(messages: object): string[] {
  return Object.values(messages).flatMap(value => (typeof value === 'object' ? textsOf(value) : [value]))
}

describe('the wiki', () => {
  it('has every page in every language', () => {
    const expected = Object.keys(LANGUAGES).flatMap(language => [
      ...CORE_PAGES.map(id => `./${language}/${id}.md`),
      ...PLUGIN_PAGES.map(id => `../../plugins/${id}/wiki/${language}.md`),
    ])
    expect(Object.keys(files).sort()).toEqual(expected.sort())
  })

  it('has the same sections in every language, each with an anchor', async () => {
    const anchors = async (language: string) => (await loadPages(language)).map(page => page.sections.map(section => section.anchor))
    expect(await anchors('de')).toEqual(await anchors('en'))
    for (const [first, ...sections] of await anchors('en')) {
      expect(first).toBe('')
      expect(sections.every(Boolean) && new Set(sections).size === sections.length).toBe(true)
    }
  })

  // Bold text names a button or setting, so a renamed one does not stay behind in the wiki.
  it('names buttons and settings as the app does', () => {
    for (const [language, messages] of Object.entries(LANGUAGES)) {
      for (const [path, markdown] of Object.entries(files).filter(([path]) => path.includes(`/${language}/`) || path.endsWith(`/${language}.md`))) {
        const ofPlugin = pluginMessages[path.replace('/wiki/', '/locales/').replace('.md', '.json')] ?? {}
        const texts = textsOf([messages, ofPlugin])
        const names = [...markdown.matchAll(/\*\*(.+?)\*\*/g)].map(match => match[1]!)
        expect(names.filter(name => !texts.some(text => text.startsWith(name))), path).toEqual([])
      }
    }
  })
})
