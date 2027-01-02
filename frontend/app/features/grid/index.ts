import type { Feature } from '~/plugin-api/types'
import { alignmentBoxLayer, gridLayer } from './grid-layer'
import { gridTool } from './grid-tool'

/** The grid of a scene and the tool that aligns it with the map. */
export const gridFeature: Feature = {
  id: 'core.grid',
  name: 'features.grid',
  settings: [
    { key: 'cellSize', type: 'cellSize', label: 'settings.cellSize', description: 'settings.cellSizeHint', default: { amount: 5, unit: 'feet' } },
    { key: 'detect', type: 'boolean', label: 'settings.gridDetect', description: 'settings.gridDetectHint', default: true },
    { key: 'showOnDisplay', type: 'boolean', label: 'settings.gridOnDisplay', description: 'settings.gridOnDisplayHint', default: true },
  ],
  setup({ addTool, addLayer }) {
    addTool(gridTool)
    addLayer(gridLayer)
    addLayer(alignmentBoxLayer)
  },
}
