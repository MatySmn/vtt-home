import type { Component } from 'vue'
import { parsePage } from '~/lib/wiki'
import type { WikiPage } from '~/lib/wiki'

/** The pages in the order of the table of contents. Each is a Markdown file per language. */
export const WIKI_PAGES = ['grid', 'basics']

const articles = import.meta.glob<Component>('./*/*.md', { import: 'default' })
const texts = import.meta.glob<string>('./*/*.md', { import: 'default', query: '?raw' })

/** Titles, sections and texts of all pages in a language. */
export function loadPages(language: string): Promise<WikiPage[]> {
  return Promise.all(WIKI_PAGES.map(async id => parsePage(id, await texts[`./${language}/${id}.md`]!())))
}

export function loadArticle(language: string, id: string): Promise<Component> {
  return articles[`./${language}/${id}.md`]!()
}
