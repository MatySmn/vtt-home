import { describe, expect, it } from 'vitest'
import { isTaken, parseLabel, tokenLabel } from './numbering'
import type { Token } from './types'

const token = (id: string, number: number | null, member: number | null = null, isPlayer = false): Token =>
  ({ id, number, member, isPlayer, sceneId: 's', imageId: 'i', name: 'Wolf', x: 0, y: 0, size: 1 })

describe('labels', () => {
  it('writes and reads numbers and letters', () => {
    for (const [label, number, member] of [['3', 3, null], ['3a', 3, 0], ['12z', 12, 25], ['1aa', 1, 26], ['1zz', 1, 701]] as const) {
      expect(tokenLabel(token('a', number, member))).toBe(label)
      expect(parseLabel(label)).toEqual({ number, member })
    }
  })

  it('accepts capitals and a space', () => {
    expect(parseLabel(' 4 B ')).toEqual({ number: 4, member: 1 })
  })

  it('reads an empty text as no number', () => {
    expect(parseLabel('  ')).toEqual({ number: null, member: null })
  })

  it('rejects everything else', () => {
    for (const text of ['0', 'a', 'a1', '1abc', '1000', '-1', '1.5']) {
      expect(parseLabel(text), text).toBeNull()
    }
  })

  it('shows no number on player characters', () => {
    expect(tokenLabel(token('a', 3, 1, true))).toBe('')
  })
})

describe('taken numbers', () => {
  const tokens = [token('single', 1), token('a', 2, 0), token('b', 2, 1), token('hero', 3, null, true)]
  const taken = (number: number | null, member: number | null = null) => isTaken(tokens, token('new', null), { number, member })

  it('belong to one monster or one group', () => {
    expect([taken(1), taken(2), taken(2, 1)]).toEqual([true, true, true])
  })

  it('are free for a new letter, below a player character and when nobody has them', () => {
    expect([taken(1, 1), taken(2, 2), taken(3), taken(4), taken(null)]).toEqual([false, false, false, false, false])
  })

  it('do not include the token itself', () => {
    expect(isTaken(tokens, tokens[0]!, { number: 1, member: null })).toBe(false)
  })
})
