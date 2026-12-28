import type { Token } from './types'

/** How a monster is told apart: a number, plus the place in its group counted from 0 for "a". */
export type TokenNumber = Pick<Token, 'number' | 'member'>

const MAX_LETTER = 26

/** 0 → a, 25 → z, 26 → aa, 27 → ab. */
function letters(member: number): string {
  const last = String.fromCharCode(97 + member % MAX_LETTER)
  return member < MAX_LETTER ? last : letters(Math.floor(member / MAX_LETTER) - 1) + last
}

/** What the badge of a token says: "3" or "3b", or nothing for player characters and without a number. */
export function tokenLabel({ isPlayer, number, member }: Pick<Token, 'isPlayer' | 'number' | 'member'>): string {
  return isPlayer || number === null ? '' : `${number}${member === null ? '' : letters(member)}`
}

/** Reads a typed label. Empty means no number, and null that it is not a label. */
export function parseLabel(text: string): TokenNumber | null {
  const trimmed = text.trim().toLowerCase()
  if (!trimmed) {
    return { number: null, member: null }
  }
  const match = /^([1-9]\d{0,2}) ?([a-z]{0,2})$/.exec(trimmed)
  if (!match) {
    return null
  }
  const member = [...match[2]!].reduce((sum, letter) => sum * MAX_LETTER + letter.charCodeAt(0) - 96, 0) - 1
  return { number: Number(match[1]), member: member < 0 ? null : member }
}

/** Whether another monster of the scene has the number, or its whole group. */
export function isTaken(tokens: Token[], token: Token, { number, member }: TokenNumber): boolean {
  return number !== null && tokens.some(other =>
    other.id !== token.id && !other.isPlayer && other.number === number && (member === null || other.member === member))
}
