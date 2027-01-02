import type { Plugin } from '~/plugin-api/types'
import { areaHelperLayer, areaLayer } from './area-layers'
import { areaTool } from './area-tool'
import { PLUGIN_ID } from './areas-state'
import { areasIcon } from './icons'
import de from './locales/de.json'
import en from './locales/en.json'
import preview from './preview.svg'

const text = (key: string) => `plugins.${PLUGIN_ID}.${key}`

/** Areas on the map, for spells, clouds and other effects. */
export const areas: Plugin = {
  id: PLUGIN_ID,
  name: text('name'),
  description: text('description'),
  icon: areasIcon,
  about: text('about'),
  preview,
  messages: { de, en },
  settings: [{
    key: 'unit',
    type: 'choice',
    label: text('settings.unit'),
    description: text('settings.unitHint'),
    options: ['feet', 'meters', 'cells'].map(value => ({ value, label: text(`settings.unitOptions.${value}`) })),
    default: 'feet',
  }],
  setup({ addTool, addLayer }) {
    addTool(areaTool)
    addLayer(areaLayer)
    addLayer(areaHelperLayer)
  },
}
