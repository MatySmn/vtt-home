import { icons } from '~/lib/icons'
import type { Feature } from '~/plugin-api/types'
import { selectTool } from './select-tool'
import { tokenLayer } from './token-layer'
import TokensPanel from './TokensPanel.vue'

/** Token images and the tokens placed and moved on the map. */
export const tokensFeature: Feature = {
  id: 'core.tokens',
  name: 'features.tokens',
  settings: [
    { key: 'snap', type: 'boolean', label: 'settings.snap', description: 'settings.snapHint', default: true },
    { key: 'numbers', type: 'boolean', label: 'settings.numbers', description: 'settings.numbersHint', default: true },
  ],
  setup({ addTool, addLayer, addPanel }) {
    addTool(selectTool)
    addLayer(tokenLayer)
    addPanel({ id: 'tokens', order: 20, icon: icons.token, label: 'tokens.panel', component: TokensPanel })
  },
}
