import { nameSearch } from './search'

export interface WikiSection {
  /** The anchor on the page; empty for the text below the page title. */
  anchor: string
  title: string
  /** Without Markdown, for the search. */
  text: string
}

export interface WikiPage {
  id: string
  title: string
  sections: WikiSection[]
}

/** A piece of text, and whether the search found it. */
export interface TextPart {
  text: string
  found: boolean
}

export interface WikiHit {
  page: string
  pageTitle: string
  anchor: string
  title: TextPart[]
  excerpt: TextPart[]
}

const MIN_QUERY_LENGTH = 2
/** How much text an excerpt shows before the first word found. */
const LEAD_LENGTH = 40
const WORDS = /([\p{L}\p{N}\p{M}]+)/u

/** Splits the heading `Align by hand {#align}` into its title and its anchor. */
export function splitHeading(heading: string): { title: string, anchor: string } {
  const [title = '', anchor = ''] = heading.split(' {#')
  return { title, anchor: anchor.replace('}', '').trim() }
}

function plainText(markdown: string): string {
  return markdown
    .replace(/<[^<>]+>/g, '')
    // Pictures.
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    // Brackets that held only icons.
    .replace(/ \(\s*\)/g, '')
    // A row of a table reads "name: text", without the header.
    .replace(/^\|.*\n\|[ |:-]+$/gm, '')
    .replace(/^\| | \|$/gm, '')
    .replace(/ \| /g, ': ')
    .replace(/^ *(?:#+|-|\d+\.) /gm, '')
    .replace(/\]\([^)]*\)|[[*`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Reads the title, the sections and their text from a Markdown file, for the table of contents and the search. */
export function parsePage(id: string, markdown: string): WikiPage {
  const sections = markdown.split(/^##? /m).slice(1).map((section) => {
    const [heading = '', ...text] = section.split('\n')
    return { ...splitHeading(heading), text: plainText(text.join('\n')) }
  })
  return { id, title: sections[0]?.title ?? id, sections }
}

function markWords(text: string, isFound: (word: string) => boolean): TextPart[] {
  // Splitting by a group keeps the words, at the odd places.
  return text.split(WORDS).map((part, index) => ({ text: part, found: index % 2 === 1 && isFound(part) }))
}

/** The text from shortly before the first word found. */
function excerptOf(parts: TextPart[]): TextPart[] {
  const first = parts.findIndex(part => part.found)
  let start = Math.max(first, 0)
  for (let length = 0; start > 0 && length < LEAD_LENGTH; start--) {
    length += parts[start - 1]!.text.length
  }
  return start > 0 ? [{ text: '… ', found: false }, ...parts.slice(start)] : parts
}

/** Finds the sections that contain every word of the query. Those with a word in the title come first. */
export function searchWiki(pages: WikiPage[], query: string): WikiHit[] {
  const terms = query.split(WORDS).filter((_, index) => index % 2 === 1)
  if (terms.join('').length < MIN_QUERY_LENGTH) {
    return []
  }
  const matches = nameSearch(query)
  const checks = terms.map(nameSearch)
  const isFound = (word: string) => checks.some(check => check(word))
  const hits = pages.flatMap(page => page.sections
    .filter(section => matches(`${page.title} ${section.title} ${section.text}`))
    .map((section) => {
      const title = markWords(section.title, isFound)
      const text = markWords(section.text, isFound)
      const rank = matches(section.title) ? 0 : title.some(part => part.found) ? 1 : text.some(part => part.found) ? 2 : 3
      return { rank, page: page.id, pageTitle: page.title, anchor: section.anchor, title, excerpt: excerptOf(text) }
    }))
  return hits
    .filter(hit => hit.rank < 3) // Found only through the title of its page.
    .sort((a, b) => a.rank - b.rank)
    .map(({ rank, ...hit }) => hit)
}
