import type { Feature } from '~/plugin-api/types'
import { pingLayer } from './ping-layer'

/** Briefly marks a point on the map for everyone. The core tools ping on a long press. */
export const pingFeature: Feature = {
  id: 'core.ping',
  name: 'features.ping',
  setup({ addLayer }) {
    addLayer(pingLayer)
  },
}
