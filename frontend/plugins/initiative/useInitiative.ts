import { usePlugin } from '~/plugin-api/usePlugin'
import type { Token } from '~/lib/types'
import {
  arrange, COUNT_20, fightersOf, groupId, groupOf, nextTurn, openTies, previousTurn, savedCombat, scoreOf, showCombat, syncOrder, throwDice,
} from './combat'
import type { Combat, Fighter, Modifiers, Roll, TieRule, Turn } from './combat'

/** What the game master enters for a fighter, only for this fight. */
export interface Entry {
  roll?: Roll
  /** Only of monsters. Characters keep theirs, see Ability. */
  advantage?: boolean
  disadvantage?: boolean
}

/** What the campaign remembers for an image, so it does not have to be entered for each fight. */
interface Ability {
  /** With the D&D rules: added to the die. */
  bonus?: number
  /** With the D&D rules, only for characters. */
  advantage?: boolean
  /** Without them: the initiative itself. */
  score?: number
}

/** Saved for the campaign, by the ID of the token image. */
export interface CampaignData {
  abilities?: Record<string, Ability>
}

/** Saved for the scene, so a fight survives reloading and changing the scene. */
export interface SceneData {
  /** Who fights, by token ID. Without a value, the settings decide. */
  members?: Record<string, boolean>
  /** By fighter ID. */
  entries?: Record<string, Entry>
  /** The numbers of the groups whose tokens roll one by one. */
  split?: number[]
  count20?: boolean
  combat?: Combat | null
}

export interface Row extends Fighter, Modifiers {
  isPlayer: boolean
  entry: Entry
  score: number | null
  /** Has a turn in the running fight. */
  fights: boolean
}

/** A tie the game master has to decide, shown by the turn bar. */
export const tie = shallowRef<{ rows: Row[], resolve: (ids: string[]) => void } | null>(null)

/** The fight on the scene: who takes part, their initiative and whose turn it is. */
export function useInitiative() {
  const {
    scene, campaignId, tokens, selectedTokens, setting, campaignData, sceneData, saveCampaignData, saveSceneData,
  } = usePlugin<CampaignData, SceneData>('initiative')

  /** Dice, bonus, advantage and initiative 20. Without these rules, the game master enters one number per fighter. */
  const dnd = computed(() => Boolean(setting('dnd')))
  const combat = computed(() => showCombat(sceneData.value?.combat, tokens.value, dnd.value))
  const count20 = computed(() => dnd.value && (sceneData.value?.count20 ?? false))

  /** The tokens that have a turn. */
  const onTurn = computed(() => new Set(combat.value?.order.flatMap(turn => turn.tokenIds)))

  function isMember(token: Token): boolean {
    const auto = setting('auto')
    return sceneData.value?.members?.[token.id]
      ?? (onTurn.value.has(token.id) || auto === 'all' || (auto === 'players' && token.isPlayer))
  }

  const rollsTogether = (groupNumber: number) => Boolean(setting('groups')) && !sceneData.value?.split?.includes(groupNumber)

  /** Everyone who takes part. While the fight runs, first those with a turn, in their order. */
  const rows = computed<Row[]>(() => {
    const members = tokens.value.filter(isMember)
    const turns = (combat.value?.order ?? []).filter(turn => !turn.count20).map(({ id, tokens: known, group = false }): Fighter => {
      const groupNumber = group ? known.map(groupOf).find(number => number !== null) : undefined
      const joins = (token: Token) => groupNumber !== undefined && groupOf(token) === groupNumber && !onTurn.value.has(token.id)
      return { id, group, tokens: members.filter(token => known.includes(token) || joins(token)) }
    }).filter(fighter => fighter.tokens.length)
    const placed = new Set(turns.flatMap(fighter => fighter.tokens))
    return [
      ...turns.map(fighter => rowOf(fighter, true)),
      ...fightersOf(members.filter(token => !placed.has(token)), rollsTogether).map(fighter => rowOf(fighter, false)),
    ]
  })
  /** Everyone else on the scene. A group takes one line, however its tokens roll. */
  const outside = computed(() => fightersOf(tokens.value.filter(token => !isMember(token)), () => true))

  const abilityOf = (imageId: string): Ability => campaignData.value?.abilities?.[imageId] ?? {}

  function rowOf(fighter: Fighter, fights: boolean): Row {
    const token = fighter.tokens[0]!
    const entry = sceneData.value?.entries?.[fighter.id] ?? {}
    const ability = abilityOf(token.imageId)
    const modifiers: Modifiers = {
      bonus: ability.bonus ?? 0,
      advantage: (token.isPlayer ? ability.advantage : entry.advantage) ?? false,
      disadvantage: entry.disadvantage ?? false,
    }
    const preset = dnd.value ? null : ability.score ?? null
    return { ...fighter, ...modifiers, entry, fights, isPlayer: token.isPlayer, score: entry.roll ? scoreOf(entry.roll, modifiers) : preset }
  }

  /** Changes some entries, and the order of a running fight with them. */
  function saveEntries(changes: Record<string, Entry> = {}) {
    // Forgets whoever no longer takes part.
    const entries = Object.fromEntries(rows.value.map(row => [row.id, changes[row.id] ?? row.entry]))
    saveSceneData({ ...sceneData.value, entries })
    void updateOrder()
  }

  async function updateOrder() {
    if (!combat.value) {
      return
    }
    const before = savedCombat(combat.value)
    const after = syncOrder(before, currentTurns(), setting('ties') as TieRule, isPlayer)
    if (JSON.stringify(after) === JSON.stringify(before)) {
      return
    }
    saveSceneData({ ...sceneData.value, combat: after })
    const moved = after.order.filter(turn => !before.order.some(old => old.id === turn.id && old.score === turn.score))
    const order = await decideTies(after.order, moved)
    if (order !== after.order && combat.value) {
      const current = combat.value.order[combat.value.turn]!.id
      saveSceneData({ ...sceneData.value, combat: { round: combat.value.round, order, turn: order.findIndex(turn => turn.id === current) } })
    }
  }

  function currentTurns(): Turn[] {
    const turns = rows.value
      .filter(row => row.score !== null)
      .map(({ id, tokens, group, score }): Turn => ({ id, tokenIds: tokens.map(token => token.id), score: score!, group }))
    return count20.value ? [...turns, COUNT_20] : turns
  }

  const rowById = (id: string) => rows.value.find(row => row.id === id)
  const isPlayer = (turn: Turn) => rowById(turn.id)?.isPlayer ?? false

  /** Asks the game master about equal scores, if the settings say so. */
  async function decideTies(order: Turn[], moved: Turn[]): Promise<Turn[]> {
    if (setting('ties') !== 'ask') {
      return order
    }
    let decided = order
    for (const turns of openTies(order, turn => rowById(turn.id)?.tokens[0]?.imageId ?? turn.id)) {
      if (turns.some(turn => moved.includes(turn))) {
        const chosen = await new Promise<string[]>((resolve) => {
          tie.value = { rows: turns.flatMap(turn => rowById(turn.id) ?? []), resolve }
        })
        tie.value = null
        decided = arrange(decided, chosen)
      }
    }
    return decided
  }

  function newRoll(row: Row): Roll {
    return !row.isPlayer && setting('monsters') === 'fixed' ? { fixed: true } : { dice: throwDice(row.advantage, row.disadvantage) }
  }

  /** Advantage or disadvantage after the throw only adds the second die. */
  function withDice(entry: Entry, advantage: boolean): Entry {
    return entry.roll && 'dice' in entry.roll
      ? { ...entry, roll: { dice: throwDice(advantage, entry.disadvantage ?? false, entry.roll.dice) } }
      : entry
  }

  const monsters = computed(() => rows.value.filter(row => !row.isPlayer))
  const emptyMonsters = computed(() => monsters.value.filter(row => row.score === null))
  const rolledMonsters = computed(() => monsters.value.filter(row => row.entry.roll && 'dice' in row.entry.roll))
  const rolled = (list: Row[]) => Object.fromEntries(list.map(row => [row.id, { ...row.entry, roll: newRoll(row) }]))

  /** What fighters without a value get by themselves: a throw for monsters, or what is set for their token. */
  function automatic(list: Row[]): Record<string, Entry> {
    if (dnd.value) {
      return rolled(setting('fill') ? list.filter(row => !row.isPlayer && row.score === null) : [])
    }
    return Object.fromEntries(list.flatMap(({ id, entry, score }) => (entry.roll || score === null ? [] : [[id, { ...entry, roll: { total: score } }]])))
  }

  /** Gives tokens that take part in the running fight their turn. */
  function join(list: Token[]) {
    const ids = new Set(list.map(token => token.id))
    const joining = rows.value.filter(row => row.tokens.some(token => ids.has(token.id)))
    if (combat.value && joining.length) {
      saveEntries(automatic(joining))
    }
  }

  function saveAbility(imageId: string, change: Ability) {
    saveCampaignData({ ...campaignData.value, abilities: { ...campaignData.value?.abilities, [imageId]: { ...abilityOf(imageId), ...change } } })
  }

  return {
    scene,
    campaignId,
    selectedTokens,
    setting,
    tokens,
    dnd,
    combat,
    rows,
    outside,
    count20,
    monsters,
    emptyMonsters,
    rolledMonsters,
    isMember,
    abilityOf,
    join,

    /** Lets tokens take part, or takes them out. New monsters in a running fight get their turn at once. */
    setMembers(list: Token[], joins: boolean) {
      const known = Object.entries(sceneData.value?.members ?? {}).filter(([id]) => tokens.value.some(token => token.id === id))
      const members = Object.fromEntries([...known, ...list.map(token => [token.id, joins])])
      saveSceneData({ ...sceneData.value, members })
      if (joins && combat.value) {
        join(list)
      }
      else {
        saveEntries()
      }
    },

    /** Whether a group is one row, or one of the rows it was split into. Null for everyone else, and once the fight runs. */
    groupState(row: Row): 'together' | 'split' | null {
      const groupNumber = groupOf(row.tokens[0]!)
      if (combat.value || groupNumber === null) {
        return null
      }
      if (row.group) {
        return row.tokens.length > 1 ? 'together' : null
      }
      return sceneData.value?.split?.includes(groupNumber) && setting('groups') ? 'split' : null
    },
    /** Lets the tokens of a group roll one by one, or together again. What was entered stays. */
    setSplit(row: Row, isSplit: boolean) {
      const groupNumber = groupOf(row.tokens[0]!)!
      const others = (sceneData.value?.split ?? []).filter(number => number !== groupNumber)
      saveSceneData({ ...sceneData.value, split: isSplit ? [...others, groupNumber] : others })
      saveEntries(isSplit
        ? Object.fromEntries(row.tokens.map(token => [token.id, row.entry]))
        : { [groupId(groupNumber)]: row.entry })
    },

    setTotal: (row: Row, total: number | null) =>
      saveEntries({ [row.id]: { ...row.entry, roll: total === null ? undefined : { total } } }),
    roll: (row: Row) => saveEntries(rolled([row])),
    /** Rolls for all monsters without a value, or again for all that were rolled. */
    rollMonsters: () => saveEntries(rolled(emptyMonsters.value.length ? emptyMonsters.value : rolledMonsters.value)),
    /** Applies to every token with the same image. */
    setAbility(imageId: string, change: Ability) {
      saveAbility(imageId, change)
      saveEntries()
    },
    setAdvantage(row: Row, advantage: boolean) {
      if (row.isPlayer) {
        saveAbility(row.tokens[0]!.imageId, { advantage })
      }
      saveEntries({ [row.id]: withDice(row.isPlayer ? row.entry : { ...row.entry, advantage }, advantage) })
    },
    setDisadvantage: (list: Row[], disadvantage: boolean) =>
      saveEntries(Object.fromEntries(list.map(row => [row.id, withDice({ ...row.entry, disadvantage }, row.advantage)]))),
    setCount20(value: boolean) {
      saveSceneData({ ...sceneData.value, count20: value })
      saveEntries()
    },

    /** Starts the fight, or returns the first fighter whose initiative is missing. */
    async start(): Promise<Row | null> {
      saveEntries(automatic(rows.value))
      const missing = rows.value.find(row => row.score === null)
      if (missing) {
        return missing
      }
      const { order } = syncOrder({ round: 1, turn: 0, order: [] }, currentTurns(), setting('ties') as TieRule, isPlayer)
      saveSceneData({ ...sceneData.value, combat: { round: 1, turn: 0, order: await decideTies(order, order) } })
      return null
    },
    end: () => saveSceneData({}),
    next: () => combat.value && saveSceneData({ ...sceneData.value, combat: nextTurn(savedCombat(combat.value)) }),
    previous: () => combat.value && saveSceneData({ ...sceneData.value, combat: previousTurn(savedCombat(combat.value)) }),
  }
}
