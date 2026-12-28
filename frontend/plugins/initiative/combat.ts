import { tokenLabel } from '~/lib/numbering'
import type { Token } from '~/lib/types'

/** What changes a throw. */
export interface Modifiers {
  bonus: number
  advantage: boolean
  disadvantage: boolean
}

/** Thrown dice, a number the game master typed in, or the fixed score of a monster that does not roll. */
export type Roll = { dice: number[] } | { total: number } | { fixed: true }

/** One turn in the order: a token, a group that acts together, or what happens at initiative 20. */
export interface Turn {
  id: string
  tokenIds: string[]
  score: number
  /** Tokens of the group that are added later join its turn. */
  group?: boolean
  count20?: boolean
}

export interface Combat {
  round: number
  /** The index of the turn in the order. */
  turn: number
  order: Turn[]
}

/** A combat with the tokens that are still on the map. */
export interface ShownCombat extends Combat {
  order: ShownTurn[]
}

export interface ShownTurn extends Turn {
  tokens: Token[]
}

/** Who gets one value for the initiative: a single token, or a whole group. */
export interface Fighter {
  id: string
  tokens: Token[]
  group: boolean
}

/** Who goes first when the initiative is equal. */
export type TieRule = 'random' | 'players' | 'monsters' | 'ask'

/** Some places act by themselves at this initiative, like the lair of a dragon. */
export const COUNT_20: Turn = { id: 'count20', tokenIds: [], score: 20, count20: true }
const DIE = 20
const FIXED_SCORE = 10
const FIXED_ADVANTAGE = 5

/** A whole number from 0 to below the limit, equally likely. */
export function randomBelow(limit: number): number {
  const range = 2 ** 32
  const [value] = crypto.getRandomValues(new Uint32Array(1))
  // The last numbers would make some results more likely than others.
  return value! < range - range % limit ? value! % limit : randomBelow(limit)
}

/** Advantage throws two dice and takes the higher one, disadvantage the lower one. Both cancel each other out. */
export function throwDice(advantage: boolean, disadvantage: boolean, thrown: number[] = []): number[] {
  const count = advantage === disadvantage ? 1 : 2
  return [...thrown, ...Array.from({ length: Math.max(0, count - thrown.length) }, () => randomBelow(DIE) + 1)]
}

/** The die that counts. */
export function usedDie(dice: number[], advantage: boolean, disadvantage: boolean): number {
  if (advantage === disadvantage) {
    return dice[0]!
  }
  return advantage ? Math.max(...dice) : Math.min(...dice)
}

export function scoreOf(roll: Roll, { bonus, advantage, disadvantage }: Modifiers): number {
  if ('total' in roll) {
    return roll.total
  }
  if ('dice' in roll) {
    return usedDie(roll.dice, advantage, disadvantage) + bonus
  }
  return FIXED_SCORE + bonus + (Number(advantage) - Number(disadvantage)) * FIXED_ADVANTAGE
}

/** Player characters by name, then monsters by number. A group is one fighter if it rolls together. */
export function fightersOf(tokens: Token[], rollsTogether: (groupNumber: number) => boolean): Fighter[] {
  const fighters = new Map<string, Fighter>()
  for (const token of [...tokens].sort(byLabel)) {
    const groupNumber = groupOf(token)
    const group = groupNumber !== null && rollsTogether(groupNumber)
    // Stays the same when the first token of a group is deleted.
    const key = group ? groupId(groupNumber) : token.id
    const fighter = fighters.get(key)
    if (fighter) {
      fighter.tokens.push(token)
    }
    else {
      fighters.set(key, { id: key, tokens: [token], group })
    }
  }
  return [...fighters.values()]
}

/** The number of the group a monster belongs to. */
export function groupOf({ isPlayer, number, member }: Token): number | null {
  return isPlayer || member === null ? null : number
}

export function groupId(groupNumber: number): string {
  return `group-${groupNumber}`
}

function byLabel(a: Token, b: Token): number {
  return Number(b.isPlayer) - Number(a.isPlayer)
    || (a.isPlayer ? 0 : (a.number ?? Infinity) - (b.number ?? Infinity) || (a.member ?? 0) - (b.member ?? 0))
    || a.name.localeCompare(b.name)
    || a.id.localeCompare(b.id)
}

/** The numbers of a fighter: "3", "1a–1d", or "1 ×7" for a group with gaps. */
export function numbersOf(tokens: Token[]): string {
  const [first] = tokens
  const last = tokens.at(-1)
  if (!first || !last || first === last) {
    return first ? tokenLabel(first) : ''
  }
  const oneGroup = tokens.every(token => token.number === first.number)
  if (!oneGroup || first.member === null || last.member === null) {
    return tokens.map(token => tokenLabel(token)).join(', ')
  }
  return last.member - first.member === tokens.length - 1
    ? `${tokenLabel(first)}–${tokenLabel(last).slice(String(last.number).length)}`
    : `${first.number} ×${tokens.length}`
}

/**
 * Puts a turn into the order: higher scores first, and initiative 20 itself
 * after everyone who rolled a 20. Among equals the rule decides, and chance where it
 * leaves a choice.
 */
export function insertTurn(order: Turn[], turn: Turn, rule: TieRule, isPlayer: (turn: Turn) => boolean): Turn[] {
  const equal = order.filter(other => other.score === turn.score && !other.count20)
  const start = order.filter(other => other.score > turn.score).length
  let [from, to] = [0, equal.length]
  if (turn.count20) {
    from = to
  }
  else if (rule === 'players' || rule === 'monsters') {
    const border = equal.filter(other => isPlayer(other) === (rule === 'players')).length
    ;[from, to] = isPlayer(turn) === (rule === 'players') ? [0, border] : [border, equal.length]
  }
  return order.toSpliced(start + from + randomBelow(to - from + 1), 0, turn)
}

/** Ties the game master should decide. Between two goblins it makes no difference. */
export function openTies(order: Turn[], imageOf: (turn: Turn) => string): Turn[][] {
  const byScore = Map.groupBy(order.filter(turn => !turn.count20), turn => turn.score)
  return [...byScore.values()].filter(turns => new Set(turns.map(imageOf)).size > 1)
}

/** Sorts some turns of the order as chosen. All others keep their places. */
export function arrange(order: Turn[], chosen: string[]): Turn[] {
  const queue = chosen.map(id => order.find(turn => turn.id === id)!)
  return order.map(turn => (chosen.includes(turn.id) ? queue.shift()! : turn))
}

/**
 * Brings the order in line with who fights now. Turns that did not change keep
 * their places, and the same fighter stays on turn. Without it, the next one is up.
 */
export function syncOrder(combat: Combat, turns: Turn[], rule: TieRule, isPlayer: (turn: Turn) => boolean): Combat {
  const kept = combat.order.flatMap(old => turns.find(turn => turn.id === old.id && turn.score === old.score) ?? [])
  const order = turns.filter(turn => !kept.includes(turn)).reduce((all, turn) => insertTurn(all, turn, rule, isPlayer), kept)
  const next = combat.order.slice(combat.turn).find(old => order.some(turn => turn.id === old.id))
  return next
    ? { round: combat.round, turn: order.findIndex(turn => turn.id === next.id), order }
    : { round: combat.round + 1, turn: 0, order }
}

export function nextTurn({ round, turn, order }: Combat): Combat {
  return turn + 1 < order.length ? { round, turn: turn + 1, order } : { round: round + 1, turn: 0, order }
}

/** Goes back, but not behind the start of the combat. */
export function previousTurn({ round, turn, order }: Combat): Combat {
  if (turn > 0) {
    return { round, turn: turn - 1, order }
  }
  return round > 1 ? { round: round - 1, turn: order.length - 1, order } : { round, turn, order }
}

/**
 * Finds the tokens of a combat. Turns without a token are gone. If it was their
 * turn, the next one is up. Returns null once nobody is left to fight.
 */
export function showCombat(combat: Combat | null | undefined, tokens: Token[], withCount20: boolean): ShownCombat | null {
  if (!combat) {
    return null
  }
  const all = combat.order.map(turn => ({ ...turn, tokens: tokens.filter(token => turn.tokenIds.includes(token.id)).sort(byLabel) }))
  const isThere = (turn: ShownTurn) => (turn.count20 ? withCount20 : turn.tokens.length > 0)
  const order = all.filter(isThere)
  if (!order.some(turn => !turn.count20)) {
    return null
  }
  const turn = all.slice(0, combat.turn).filter(isThere).length
  return turn < order.length ? { round: combat.round, turn, order } : { round: combat.round + 1, turn: 0, order }
}

/** A bonus as it is written on a character sheet. */
export function signed(bonus: number): string {
  return `${bonus < 0 ? '−' : '+'}${Math.abs(bonus)}`
}

/** The part of a combat that is saved. */
export function savedCombat({ round, turn, order }: ShownCombat): Combat {
  return { round, turn, order: order.map(({ tokens, ...rest }) => ({ ...rest, tokenIds: tokens.map(token => token.id) })) }
}
