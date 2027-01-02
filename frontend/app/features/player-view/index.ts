import type { Feature } from '~/plugin-api/types'
import { frameLayer } from './frame-layer'
import { frameTool } from './frame-tool'

/** The part of the map the shared display shows. */
export const playerViewFeature: Feature = {
  id: 'core.player-view',
  name: 'features.playerView',
  setup({ addTool, addLayer }) {
    addTool(frameTool)
    addLayer(frameLayer)
  },
}
