import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, nextTick, reactive, ref, shallowRef } from 'vue'
import type { Token } from '~/lib/types'
import type { CampaignData, SceneData } from './useInitiative'

// Nuxt imports these automatically.
vi.stubGlobal('computed', computed)
vi.stubGlobal('shallowRef', shallowRef)

const settings = reactive<Record<string, unknown>>({})
const tokens = ref<Token[]>([])
const campaignData = ref<CampaignData>()
const sceneData = ref<SceneData>()

vi.mock('~/plugin-api/usePlugin', () => ({
  usePlugin: () => ({
    tokens,
    campaignData,
    sceneData,
    setting: (key: string) => settings[key],
    saveCampaignData: (data: CampaignData) => (campaignData.value = data),
    saveSceneData: (data: SceneData) => (sceneData.value = data),
  }),
}))

const { tie, useInitiative } = await import('./useInitiative')

/** Tokens named like "Bram", "Wolf 1a" or "Goblin 2". The name is also the image. */
function place(...labels: string[]) {
  tokens.value = [...tokens.value, ...labels.map((label): Token => {
    const [, name = '', number, letter] = /^(\w+?)(?: (\d+)([a-z]?))?$/.exec(label)!
    return {
      id: label,
      sceneId: 's',
      imageId: name,
      name,
      x: 0,
      y: 0,
      size: 1,
      number: number ? Number(number) : null,
      member: letter ? letter.charCodeAt(0) - 97 : null,
      isPlayer: !number,
    }
  })]
}

const initiative = useInitiative()
const row = (id: string) => initiative.rows.value.find(candidate => candidate.tokens[0]!.id === id)!
const scores = () => Object.fromEntries(initiative.rows.value.map(({ tokens: [first], score }) => [first!.id, score]))
const order = () => initiative.combat.value?.order.map(turn => turn.tokens[0]?.id ?? turn.id)
const current = () => initiative.combat.value?.order[initiative.combat.value.turn]?.tokens[0]?.id

beforeEach(() => {
  Object.assign(settings, { dnd: false, fill: true, auto: 'all', ties: 'players', groups: true })
  tokens.value = []
  campaignData.value = undefined
  sceneData.value = undefined
  place('Bram', 'Wolf 1a', 'Wolf 1b', 'Goblin 2')
})

describe('who takes part', () => {
  it('follows the setting until the game master decides', () => {
    settings.auto = 'players'
    expect(Object.keys(scores())).toEqual(['Bram'])
    expect(initiative.outside.value).toHaveLength(2)
    initiative.setMembers(tokens.value.filter(token => token.name === 'Wolf'), true)
    initiative.setMembers(tokens.value.filter(token => token.name === 'Bram'), false)
    expect(Object.keys(scores())).toEqual(['Wolf 1a'])
  })
})

describe('without the D&D rules', () => {
  it('starts only once everyone has a value, and names the first without one', async () => {
    initiative.setTotal(row('Wolf 1a'), 14)
    initiative.setTotal(row('Bram'), 9)
    expect((await initiative.start())?.id).toBe('Goblin 2')
    expect(initiative.combat.value).toBeNull()
    initiative.setTotal(row('Goblin 2'), 17)
    expect(await initiative.start()).toBeNull()
    expect(order()).toEqual(['Goblin 2', 'Wolf 1a', 'Bram'])
  })

  it('ignores dice and initiative 20 of the D&D rules', async () => {
    sceneData.value = { count20: true }
    for (const { id } of initiative.rows.value) {
      initiative.setTotal(initiative.rows.value.find(candidate => candidate.id === id)!, 12)
    }
    await initiative.start()
    expect(order()).not.toContain('count20')
  })
})

describe('with the D&D rules', () => {
  beforeEach(() => {
    settings.dnd = true
  })

  it('rolls for monsters at the start, once per group, but not for characters', async () => {
    expect((await initiative.start())?.id).toBe('Bram')
    const { Bram, ...monsters } = scores()
    expect(Bram).toBeNull()
    expect(Object.values(monsters).every(score => score! >= 1 && score! <= 20)).toBe(true)
    expect(Object.keys(monsters)).toEqual(['Wolf 1a', 'Goblin 2'])
  })

  it('leaves monsters empty if the settings say so', async () => {
    settings.fill = false
    initiative.setTotal(row('Bram'), 9)
    expect((await initiative.start())?.tokens[0]!.id).toBe('Wolf 1a')
  })

  it('adds the bonus of the token to a throw, also afterwards', () => {
    initiative.rollMonsters()
    const before = scores()
    initiative.setAbility('Wolf', { bonus: 3 })
    expect(scores()).toEqual({ ...before, 'Wolf 1a': before['Wolf 1a']! + 3 })
  })

  it('remembers advantage for a character, but only for this fight for a monster', () => {
    initiative.setAdvantage(row('Bram'), true)
    initiative.setAdvantage(row('Wolf 1a'), true)
    initiative.end()
    expect([row('Bram').advantage, row('Wolf 1a').advantage]).toEqual([true, false])
  })

  it('adds a second die when advantage comes after the throw', () => {
    initiative.roll(row('Bram'))
    const [first] = (row('Bram').entry.roll as { dice: number[] }).dice
    initiative.setAdvantage(row('Bram'), true)
    const { dice } = row('Bram').entry.roll as { dice: number[] }
    expect(dice).toEqual([first, expect.any(Number)])
    expect(scores().Bram).toBe(Math.max(...dice))
  })

  it('adds and removes initiative 20 in a running fight', async () => {
    initiative.setTotal(row('Bram'), 20)
    initiative.setTotal(row('Wolf 1a'), 21)
    initiative.setTotal(row('Goblin 2'), 5)
    await initiative.start()
    initiative.setCount20(true)
    expect(order()).toEqual(['Wolf 1a', 'Bram', 'count20', 'Goblin 2'])
    settings.dnd = false
    expect(order()).toEqual(['Wolf 1a', 'Bram', 'Goblin 2'])
  })
})

describe('groups', () => {
  it('can be split and joined again, with what was entered', () => {
    initiative.setTotal(row('Wolf 1a'), 14)
    initiative.setSplit(row('Wolf 1a'), true)
    expect(scores()).toEqual({ 'Bram': null, 'Wolf 1a': 14, 'Wolf 1b': 14, 'Goblin 2': null })
    initiative.setTotal(row('Wolf 1b'), 6)
    expect(initiative.groupState(row('Wolf 1b'))).toBe('split')
    initiative.setSplit(row('Wolf 1a'), false)
    expect(scores()).toEqual({ 'Bram': null, 'Wolf 1a': 14, 'Goblin 2': null })
  })
})

describe('a running fight', () => {
  beforeEach(async () => {
    initiative.setTotal(row('Bram'), 15)
    initiative.setTotal(row('Wolf 1a'), 12)
    initiative.setTotal(row('Goblin 2'), 5)
    await initiative.start()
    initiative.next()
  })

  it('gives tokens that are placed later their turn, and keeps who is up', () => {
    place('Goblin 3', 'Wolf 1c')
    initiative.join(tokens.value.slice(-2))
    expect(order()).toEqual(['Bram', 'Wolf 1a', 'Goblin 2'])
    initiative.setTotal(row('Goblin 3'), 18)
    expect(order()).toEqual(['Goblin 3', 'Bram', 'Wolf 1a', 'Goblin 2'])
    expect(row('Wolf 1a').tokens).toHaveLength(3)
    expect(current()).toBe('Wolf 1a')
  })

  it('goes on to the next one when whoever is up leaves', () => {
    initiative.setMembers(row('Wolf 1a').tokens, false)
    expect(order()).toEqual(['Bram', 'Goblin 2'])
    expect(current()).toBe('Goblin 2')
  })

  it('leaves out whoever has no value any more', () => {
    initiative.setTotal(row('Wolf 1a'), null)
    expect(order()).toEqual(['Bram', 'Goblin 2'])
    expect(scores()['Wolf 1a']).toBeNull()
  })

  it('goes on when an older version took the scores from elsewhere', () => {
    const entries = JSON.parse('{ "Bram": {}, "group-1": { "roll": { "fixed": true } } }')
    sceneData.value = { ...sceneData.value, entries: { ...sceneData.value!.entries, ...entries } }
    expect(scores()).toEqual({ 'Bram': 15, 'Wolf 1a': 12, 'Goblin 2': 5 })
    initiative.setTotal(row('Goblin 2'), 13)
    expect(order()).toEqual(['Bram', 'Goblin 2', 'Wolf 1a'])
    initiative.end()
    sceneData.value = { entries }
    expect(scores()).toEqual({ 'Bram': null, 'Wolf 1a': null, 'Goblin 2': null })
  })

  it('forgets everything about the fight at its end, but not about the tokens', () => {
    initiative.setAbility('Wolf', { bonus: 3 })
    initiative.end()
    expect(initiative.combat.value).toBeNull()
    expect(scores()).toEqual({ 'Bram': null, 'Wolf 1a': null, 'Goblin 2': null })
    expect(initiative.abilityOf('Wolf').bonus).toBe(3)
  })
})

describe('ties the game master decides', () => {
  it('asks who goes first', async () => {
    settings.ties = 'ask'
    initiative.setTotal(row('Bram'), 12)
    initiative.setTotal(row('Wolf 1a'), 12)
    initiative.setTotal(row('Goblin 2'), 5)
    const started = initiative.start()
    await nextTick()
    expect(tie.value?.rows.map(({ score }) => score)).toEqual([12, 12])
    tie.value!.resolve([row('Wolf 1a').id, row('Bram').id])
    await started
    expect(tie.value).toBeNull()
    expect(order()).toEqual(['Wolf 1a', 'Bram', 'Goblin 2'])
  })
})
