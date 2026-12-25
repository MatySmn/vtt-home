import type { Component } from 'vue'
import type { IconName } from '~/lib/icons'
import { parsePage } from '~/lib/wiki'
import type { WikiPage } from '~/lib/wiki'

/** The pages in the order of the table of contents. Each is a Markdown file per language. */
export const WIKI_PAGES = ['scenes', 'tokens', 'grid', 'player-view', 'ping', 'move', 'rotate']

/** Only for features with their own button in the tool rail or the side panel. */
export const WIKI_ICONS: Record<string, IconName> = {
  'scenes': 'map',
  'tokens': 'token',
  'grid': 'grid',
  'player-view': 'monitor',
}

const articles = import.meta.glob<Component>('./*/*.md', { import: 'default' })
const texts = import.meta.glob<string>('./*/*.md', { import: 'default', query: '?raw' })

/** Titles, sections and texts of all pages in a language. */
export function loadPages(language: string): Promise<WikiPage[]> {
  return Promise.all(WIKI_PAGES.map(async id => parsePage(id, await texts[`./${language}/${id}.md`]!())))
}

export function loadArticle(language: string, id: string): Promise<Component> {
  return articles[`./${language}/${id}.md`]!()
}
