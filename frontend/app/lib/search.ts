import type { FolderBranch } from './folders'

// Letters that Unicode does not split into a base letter and an accent.
const SPECIAL_LETTERS: Record<string, string> = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', đ: 'd' }
const UMLAUTS: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue' }

/** The words of a text without case, accents and punctuation. */
function wordsOf(text: string): string[] {
  return text
    .replace(/[ßæœøłđ]/g, letter => SPECIAL_LETTERS[letter]!)
    .normalize('NFD')
    .replace(/[\p{M}'’]/gu, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

/**
 * The two ways people type umlauts: "ä" as "ae" and as plain "a". A name and a
 * query match if they do so in either spelling. File names from a Mac store "ä"
 * as two characters, so they are joined first.
 */
function spellings(text: string): string[][] {
  const lower = text.normalize('NFC').toLowerCase()
  return [wordsOf(lower.replace(/[äöü]/g, letter => UMLAUTS[letter]!)), wordsOf(lower)]
}

/** Whether a word contains the term, or the words from one on spell it when joined ("goblin2" finds "Goblin 2"). */
function hasTerm(words: string[], term: string): boolean {
  return words.some((word, index) => word.includes(term) || words.slice(index).join('').startsWith(term))
}

/** Returns a check for names that contain every word of the query, in any order. */
export function nameSearch(query: string): (name: string) => boolean {
  const queries = spellings(query)
  return (name) => {
    const names = spellings(name)
    return queries.some((terms, spelling) => terms.every(term => hasTerm(names[spelling]!, term)))
  }
}

/**
 * Keeps the items whose name matches, and the folders that lead to them. Folder
 * names count too, so searching for a folder shows what is in it. The folder
 * with keepId always stays, so a new one can still be named.
 */
export function searchTree<T extends { name: string }>(
  branch: FolderBranch<T>,
  matches: (name: string) => boolean,
  keepId: string | null = null,
  path = '',
): FolderBranch<T> {
  const folders = branch.folders
    .map(node => ({ ...node, ...searchTree(node, matches, keepId, `${path} ${node.folder.name}`) }))
    .filter(node => node.items.length || node.folders.length || node.folder.id === keepId || matches(`${path} ${node.folder.name}`))
  return { folders, items: branch.items.filter(item => matches(`${path} ${item.name}`)) }
}
