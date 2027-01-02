import { describe, expect, it } from 'vitest'
import { parsePage, searchWiki, splitHeading } from './wiki'
import type { TextPart } from './wiki'

const grid = parsePage('grid', `<script setup lang="ts">
import UiIcon from '~/components/UiIcon.vue'
</script>

# Raster

Sagt, wo die **Felder** liegen.

![Ein Raster auf einer Karte](../grid.svg)

Öffne es mit <UiIcon icon="grid" /> oder <kbd>G</kbd>.

## Von Hand ausrichten {#align}

<AlignDrawing />

1. Zieh an den [Ecken](/wiki/basics) (<UiIcon icon="square" /> <UiIcon icon="none" />).
2. Für die letzten Pixel nimmst du die Pfeiltasten.

### Größe

- **Breite** und Höhe eines Feldes, auch wenn der Text davor so lang ist, dass er nicht mehr ganz zu sehen ist.

## Tokens {#tokens}

Tokens rasten im nächsten Feld ein.

| Einstellung | Ausgeschaltet |
| --- | --- |
| **Einrasten** | Tokens bleiben liegen. |
`)
const basics = parsePage('basics', '# Kurz erklärt\n\nKleines.\n\n## Karte drehen {#rotate}\n\nDreht die Karte, auch für die Spieler.\n')
const pages = [grid, basics]

const find = (query: string) => searchWiki(pages, query).map(hit => `${hit.page}#${hit.anchor}`)
const found = (parts: TextPart[]) => parts.filter(part => part.found).map(part => part.text)
const plain = (parts: TextPart[]) => parts.map(part => part.text).join('')

describe('splitHeading', () => {
  it('separates the anchor from the title', () => {
    expect(splitHeading('Align by hand {#align}')).toEqual({ title: 'Align by hand', anchor: 'align' })
    expect(splitHeading('Grid')).toEqual({ title: 'Grid', anchor: '' })
  })
})

describe('parsePage', () => {
  it('reads the title and the sections', () => {
    expect(grid.title).toBe('Raster')
    expect(grid.sections.map(({ anchor, title }) => [anchor, title])).toEqual([
      ['', 'Raster'],
      ['align', 'Von Hand ausrichten'],
      ['tokens', 'Tokens'],
    ])
  })

  it('leaves out Markdown, HTML and scripts', () => {
    expect(grid.sections[0]!.text).toBe('Sagt, wo die Felder liegen. Öffne es mit oder G.')
    expect(grid.sections[1]!.text).toMatch(/^Zieh an den Ecken\. Für die letzten Pixel nimmst du die Pfeiltasten\. Größe Breite und Höhe/)
    expect(grid.sections[2]!.text).toBe('Tokens rasten im nächsten Feld ein. Einrasten: Tokens bleiben liegen.')
  })
})

describe('searchWiki', () => {
  it('finds words in titles and texts', () => {
    expect(find('ausrichten')).toEqual(['grid#align'])
    expect(find('pfeiltasten')).toEqual(['grid#align'])
    expect(find('spieler')).toEqual(['basics#rotate'])
  })

  it('needs every word, in any order', () => {
    expect(find('karte spieler')).toEqual(['basics#rotate'])
    expect(find('spieler karte')).toEqual(['basics#rotate'])
    expect(find('karte pfeiltasten')).toEqual([])
  })

  it.each(['größe', 'GRÖSSE', 'groesse', 'grosse', 'gro\u0308ße'])('finds umlauts written as %j', (query) => {
    expect(find(query)).toEqual(['grid#align'])
  })

  it('puts sections with the word in their title first', () => {
    expect(find('raste')).toEqual(['grid#', 'grid#tokens'])
    expect(find('feld')).toEqual(['grid#', 'grid#align', 'grid#tokens'])
  })

  it('takes the page into account, but does not list all of its sections', () => {
    expect(find('raster tokens')).toEqual(['grid#tokens'])
    expect(find('raster')).toEqual(['grid#'])
  })

  it('marks the words and shows the text around the first one', () => {
    const [hit] = searchWiki(pages, 'hohe')
    expect(found(hit!.excerpt)).toEqual(['Höhe'])
    expect(plain(hit!.excerpt)).toMatch(/^… .{40,60}Höhe eines Feldes/)
    expect(found(searchWiki(pages, 'dreh')[0]!.title)).toEqual(['drehen'])
    expect(plain(searchWiki(pages, 'dreh')[0]!.excerpt)).toBe('Dreht die Karte, auch für die Spieler.')
  })

  it('finds nothing for an unknown word, a single letter or punctuation', () => {
    expect([...find('goblin'), ...find(' a '), ...find('–?!'), ...find('')]).toEqual([])
  })
})
