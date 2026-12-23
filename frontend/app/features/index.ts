import type { Plugin } from '~/plugin-api/types'
import { gridFeature } from './grid'
import { pingFeature } from './ping'
import { playerViewFeature } from './player-view'
import { scenesFeature } from './scenes'
import { tokensFeature } from './tokens'

/** The core features (see ADR-002). They use the same extension points as plugins. */
export const corePlugins: Plugin[] = [scenesFeature, tokensFeature, gridFeature, playerViewFeature, pingFeature]
