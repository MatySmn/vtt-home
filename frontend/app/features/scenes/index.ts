import { icons } from '~/lib/icons'
import type { Plugin } from '~/plugin-api/types'
import ScenesPanel from './ScenesPanel.vue'

/** The scenes of a campaign: their maps, and which one the players see. */
export const scenesFeature: Plugin = {
  id: 'core.scenes',
  name: 'features.scenes',
  settings: [
    { key: 'tabs', type: 'boolean', label: 'settings.sceneTabs', description: 'settings.sceneTabsHint', default: true },
  ],
  setup({ addPanel }) {
    addPanel({ id: 'scenes', order: 10, icon: icons.map, label: 'scenes.panel', component: ScenesPanel })
  },
}
