import { describe, expect, it, vi } from 'vitest'
import type { Token } from '~/lib/types'
import {
  arrange, COUNT_20, fightersOf, insertTurn, nextTurn, numbersOf, openTies, previousTurn, savedCombat, scoreOf, showCombat, signed, syncOrder, throwDice, usedDie,
} from './combat'
import type { Combat, TieRule, Turn } from './combat'

/** A token from its label, like "3", "1b", or a name for a character. */
function token(label: string): Token {
  const [, number, letter] = /^(\d+)([a-z]?)$/.exec(label) ?? []
  return {
    id: label,
    sceneId: 's',
    imageId: 'image',
    name: number ? 'Wolf' : label,
    x: 0,
    y: 0,
    size: 1,
    number: number ? Number(number) : null,
    member: letter ? letter.charCodeAt(0) - 97 : null,
    isPlayer: !number,
  }
}
const tokens = (labels: string) => labels.split(' ').map(token)

/** Turns from "Bram:15 1:12", each with one token. */
const turns = (text: string): Turn[] => text.split(' ').map((part) => {
  const [id = '', score] = part.split(':')
  return id === COUNT_20.id ? COUNT_20 : { id, tokenIds: [id], score: Number(score) }
})
const ids = (order: Turn[]) => order.map(turn => turn.id).join(' ')
const isPlayer = (turn: Turn) => !/^\d/.test(turn.id)

const plain = { bonus: 2, advantage: false, disadvantage: false }

/** All results of something random, sorted. */
const outcomes = (run: () => string) => [...new Set(Array.from({ length: 200 }, run))].sort()

describe('throwing', () => {
  it('throws numbers from 1 to 20', () => {
    const thrown = new Set(Array.from({ length: 2000 }, () => throwDice(false, false)[0]!))
    expect([Math.min(...thrown), Math.max(...thrown), thrown.size]).toEqual([1, 20, 20])
  })

  it('throws again for numbers that would favor some results', () => {
    const random = vi.spyOn(crypto, 'getRandomValues')
      .mockImplementationOnce((array) => Object.assign(array!, { 0: 2 ** 32 - 1 }))
      .mockImplementationOnce((array) => Object.assign(array!, { 0: 4 }))
    expect(throwDice(false, false)).toEqual([5])
    expect(random).toHaveBeenCalledTimes(2)
    random.mockRestore()
  })

  it('throws two dice with advantage or disadvantage, and one if both cancel each other out', () => {
    expect([throwDice(true, false), throwDice(false, true), throwDice(true, true)].map(dice => dice.length)).toEqual([2, 2, 1])
  })

  it('keeps what was thrown and only adds what is missing', () => {
    expect(throwDice(true, false, [7])).toEqual([7, expect.any(Number)])
    expect(throwDice(false, false, [7, 12])).toEqual([7, 12])
  })

  it('counts the higher die with advantage and the lower one with disadvantage', () => {
    expect(usedDie([7, 12], true, false)).toBe(12)
    expect(usedDie([12, 7], false, true)).toBe(7)
    expect(usedDie([7, 12], true, true)).toBe(7)
  })
})

describe('scoreOf', () => {
  it('adds the bonus to dice, but not to a number typed in', () => {
    expect(scoreOf({ dice: [7, 12] }, { ...plain, advantage: true })).toBe(14)
    expect(scoreOf({ total: 7 }, { ...plain, advantage: true })).toBe(7)
  })

  it('has a fixed score that advantage and disadvantage move by 5', () => {
    expect(scoreOf({ fixed: true }, plain)).toBe(12)
    expect(scoreOf({ fixed: true }, { ...plain, advantage: true })).toBe(17)
    expect(scoreOf({ fixed: true }, { ...plain, disadvantage: true })).toBe(7)
    expect(scoreOf({ fixed: true }, { bonus: -1, advantage: true, disadvantage: true })).toBe(9)
  })
})

describe('fightersOf', () => {
  const list = tokens('2 1b Thalia 10 1a Bram')

  it('lists characters by name and then monsters by number, with groups as one', () => {
    const fighters = fightersOf(list, () => true)
    expect(fighters.map(fighter => fighter.tokens.map(({ id }) => id).join(' '))).toEqual(['Bram', 'Thalia', '1a 1b', '2', '10'])
    expect(fighters.map(fighter => fighter.group)).toEqual([false, false, true, false, false])
  })

  it('lets the tokens of a group act one by one', () => {
    expect(fightersOf(list, () => false)).toHaveLength(6)
  })

  it('keeps the id of a group when its first token is gone', () => {
    const idOf = (labels: string) => fightersOf(tokens(labels), () => true)[0]!.id
    expect(idOf('1b 1c')).toBe(idOf('1a 1b 1c'))
  })
})

describe('labels', () => {
  it.each([
    ['3', '3'],
    ['Bram', ''],
    ['1a 1b 1c', '1a–c'],
    ['1a 1c', '1 ×2'],
    ['1a 2', '1a, 2'],
  ])('writes the numbers of %s as "%s"', (labels, expected) => {
    expect(numbersOf(tokens(labels))).toBe(expected)
  })

  it('writes a bonus with its sign', () => {
    expect([signed(3), signed(0), signed(-1)]).toEqual(['+3', '+0', '−1'])
  })
})

describe('insertTurn', () => {
  const add = (order: string, turn: string, rule: TieRule) => outcomes(() => ids(insertTurn(turns(order), turns(turn)[0]!, rule, isPlayer)))

  it('puts higher scores first', () => {
    expect(add('Bram:15 1:8', '2:12', 'random')).toEqual(['Bram 2 1'])
  })

  it('leaves ties to chance', () => {
    expect(add('Bram:15 1:15', '2:15', 'random')).toEqual(['2 Bram 1', 'Bram 1 2', 'Bram 2 1'])
  })

  it('puts players or monsters first, and leaves the rest to chance', () => {
    expect(add('Bram:15 1:15', 'Thalia:15', 'players')).toEqual(['Bram Thalia 1', 'Thalia Bram 1'])
    expect(add('Bram:15 1:15', '2:15', 'players')).toEqual(['Bram 1 2', 'Bram 2 1'])
    expect(add('1:15 Bram:15', '2:15', 'monsters')).toEqual(['1 2 Bram', '2 1 Bram'])
  })

  it('puts initiative 20 after everyone who has a 20', () => {
    expect(add('Bram:20 1:20 2:19', 'count20', 'random')).toEqual(['Bram 1 count20 2'])
    expect(add('Bram:20 count20 2:19', '1:20', 'random')).toEqual(['1 Bram count20 2', 'Bram 1 count20 2'])
  })
})

describe('ties the game master decides', () => {
  const order = turns('Bram:20 count20 1:15 2:15 Thalia:15 3:4 4:4')

  it('finds equal scores, but not between tokens with the same image', () => {
    const imageOf = (turn: Turn) => (isPlayer(turn) ? turn.id : 'wolf')
    expect(openTies(order, imageOf).map(ids)).toEqual(['1 2 Thalia'])
  })

  it('sorts only the chosen ones', () => {
    expect(ids(arrange(order, ['Thalia', '2', '1']))).toBe('Bram count20 Thalia 2 1 3 4')
    expect(arrange(order, [])).toEqual(order)
  })
})

describe('turns', () => {
  const combat = (round: number, turn: number, order = 'Bram:15 1:12 2:8'): Combat => ({ round, turn, order: turns(order) })
  const place = ({ round, turn, order }: Combat) => `${round} ${order[turn]!.id}`

  it('goes on to the next round after the last one', () => {
    expect(place(nextTurn(combat(1, 0)))).toBe('1 1')
    expect(place(nextTurn(combat(1, 2)))).toBe('2 Bram')
  })

  it('goes back, but not behind the start', () => {
    expect(place(previousTurn(combat(2, 1)))).toBe('2 Bram')
    expect(place(previousTurn(combat(2, 0)))).toBe('1 2')
    expect(place(previousTurn(combat(1, 0)))).toBe('1 Bram')
  })

  const sync = (from: Combat, now: string) => {
    const { order, ...rest } = syncOrder(from, turns(now), 'random', isPlayer)
    return `${ids(order)} | ${place({ ...rest, order })}`
  }

  it('keeps who is up when others join, leave or change', () => {
    expect(sync(combat(1, 1), 'Bram:15 1:12 2:8 3:20')).toBe('3 Bram 1 2 | 1 1')
    expect(sync(combat(1, 1), '1:12 2:8')).toBe('1 2 | 1 1')
    expect(sync(combat(1, 1), 'Bram:15 1:3 2:8')).toBe('Bram 2 1 | 1 1')
  })

  it('goes on to the next one when whoever is up leaves', () => {
    expect(sync(combat(1, 1), 'Bram:15 2:8')).toBe('Bram 2 | 1 2')
    expect(sync(combat(1, 2), 'Bram:15 1:12')).toBe('Bram 1 | 2 Bram')
  })
})

describe('showCombat', () => {
  const combat: Combat = {
    round: 1,
    turn: 2,
    order: [{ id: 'group-1', tokenIds: ['1a', '1b'], score: 20, group: true }, COUNT_20, { id: 'Bram', tokenIds: ['Bram'], score: 9 }],
  }
  const show = (labels: string, withCount20 = true) => {
    const shown = showCombat(combat, tokens(labels), withCount20)
    return shown && `${ids(shown.order)} | ${shown.round} ${shown.order[shown.turn]!.id}`
  }

  it('leaves out turns whose tokens are gone', () => {
    expect(show('1a 1b Bram')).toBe('group-1 count20 Bram | 1 Bram')
    expect(show('1b Bram')).toBe('group-1 count20 Bram | 1 Bram')
    expect(show('Bram')).toBe('count20 Bram | 1 Bram')
    expect(show('1a')).toBe('group-1 count20 | 2 group-1')
  })

  it('leaves out initiative 20 without the D&D rules', () => {
    expect(show('1a Bram', false)).toBe('group-1 Bram | 1 Bram')
  })

  it('is over when nobody is left', () => {
    expect(show('7')).toBeNull()
    expect(showCombat(undefined, tokens('1a'), true)).toBeNull()
  })

  it('saves only the tokens that are left', () => {
    expect(savedCombat(showCombat(combat, tokens('1b Bram'), true)!)).toEqual({
      ...combat,
      order: [{ ...combat.order[0], tokenIds: ['1b'] }, COUNT_20, combat.order[2]],
    })
  })
})
