import type { Component } from 'vue'
import type { IconName } from '~/lib/icons'
import { parsePage } from '~/lib/wiki'
import type { WikiPage } from '~/lib/wiki'

/** The pages of the core in the order of the table of contents. Each is a Markdown file per language. */
export const CORE_PAGES = ['scenes', 'tokens', 'grid', 'player-view', 'ping', 'move', 'rotate']

/** Only for features with their own button in the tool rail or the side panel. */
export const WIKI_ICONS: Record<string, IconName> = {
  'scenes': 'map',
  'tokens': 'token',
  'grid': 'grid',
  'player-view': 'monitor',
}

// A plugin brings one page, named after the plugin.
const articles = import.meta.glob<Component>(['./*/*.md', '../../plugins/*/wiki/*.md'], { import: 'default' })
const texts = import.meta.glob<string>(['./*/*.md', '../../plugins/*/wiki/*.md'], { import: 'default', query: '?raw' })

export const PLUGIN_PAGES = [...new Set(Object.keys(texts).flatMap(path => /plugins\/([^/]+)\//.exec(path)?.[1] ?? []))]
export const WIKI_PAGES = [...CORE_PAGES, ...PLUGIN_PAGES]

function pathOf(language: string, id: string): string {
  return CORE_PAGES.includes(id) ? `./${language}/${id}.md` : `../../plugins/${id}/wiki/${language}.md`
}

/** Titles, sections and texts of all pages in a language. */
export function loadPages(language: string): Promise<WikiPage[]> {
  return Promise.all(WIKI_PAGES.map(async id => parsePage(id, await texts[pathOf(language, id)]!())))
}

export function loadArticle(language: string, id: string): Promise<Component> {
  return articles[pathOf(language, id)]!()
}
