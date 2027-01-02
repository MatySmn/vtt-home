import { tokensOfScene } from '~/lib/live-state'
import type { Plugin } from '~/plugin-api/types'
import { showCombat } from './combat'
import { d20 } from './icons'
import InitiativeSetting from './InitiativeSetting.vue'
import InitiativePanel from './InitiativePanel.vue'
import FightAction from './FightAction.vue'
import de from './locales/de.json'
import en from './locales/en.json'
import preview from './preview.svg'
import TurnBar from './TurnBar.vue'
import type { SceneData } from './useInitiative'

const id = 'initiative'
const text = (key: string) => `plugins.${id}.${key}`
const choice = (key: string, values: string[]) => ({
  key,
  type: 'choice' as const,
  label: text(`settings.${key}`),
  options: values.map(value => ({ value, label: text(`settings.${key}Options.${value}`) })),
  default: values[0]!,
})
const onOff = (key: string, isOn: boolean, hint = false) => ({
  key,
  type: 'boolean' as const,
  label: text(`settings.${key}`),
  description: hint ? text(`settings.${key}Hint`) : undefined,
  default: isOn,
})

/** The turn order of a fight, for everyone at the table. */
export const initiative: Plugin = {
  id,
  name: text('name'),
  description: text('description'),
  icon: d20,
  about: text('about'),
  extensions: [{ name: text('settings.dnd'), description: text('dnd') }],
  preview,
  messages: { de, en },
  settings: [
    onOff('dnd', false, true),
    { ...choice('monsters', ['roll', 'fixed']), under: 'dnd' },
    { ...onOff('fill', true), under: 'dnd' },
    choice('auto', ['players', 'all', 'none']),
    choice('ties', ['random', 'players', 'monsters', 'ask']),
    onOff('groups', true, true),
    choice('display', ['top', 'bottom', 'hidden']),
    choice('size', ['small', 'medium', 'large']),
    onOff('round', true),
    onOff('highlight', true),
  ],
  setup({ addPanel, addOverlay, addHighlight, addTokenAction, addTokenSetting }) {
    addPanel({ id, order: 30, icon: d20, label: text('name'), component: InitiativePanel })
    addOverlay({ id, order: 10, views: ['gm', 'display'], component: TurnBar })
    addTokenAction({ id, order: 10, component: FightAction })
    addTokenSetting({ id, order: 10, component: InitiativeSetting })
    addHighlight({
      id,
      tokens(map) {
        if (!map.scene || !map.state || !map.setting(id, 'highlight')) {
          return []
        }
        const saved = (map.sceneData(id) as SceneData | undefined)?.combat
        const combat = showCombat(saved, tokensOfScene(map.state, map.scene.id), Boolean(map.setting(id, 'dnd')))
        return combat?.order[combat.turn]?.tokens.map(token => token.id) ?? []
      },
    })
  },
}
