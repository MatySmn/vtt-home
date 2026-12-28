import { byName } from './folders'
import type { Campaign, Folder, PluginData, Scene, Token, TokenImage } from './types'

/** Everything a client knows about its campaign. */
export interface LiveState {
  campaign: Campaign
  folders: Record<string, Folder>
  scenes: Record<string, Scene>
  tokenImages: Record<string, TokenImage>
  tokens: Record<string, Token>
  /** By pluginDataKey. */
  pluginData: Record<string, PluginData>
}

export interface Snapshot {
  campaign: Campaign
  folders: Folder[]
  scenes: Scene[]
  tokenImages: TokenImage[]
  tokens: Token[]
  pluginData: PluginData[]
}

export type LiveEvent =
  | { type: 'snapshot', data: Snapshot }
  | { type: 'campaign.saved', data: Campaign }
  | { type: 'folder.saved', data: Folder }
  | { type: 'folder.deleted', data: { id: string } }
  | { type: 'scene.saved', data: Scene }
  | { type: 'scene.deleted', data: { id: string } }
  | { type: 'tokenImage.saved', data: TokenImage }
  | { type: 'tokenImage.deleted', data: { id: string } }
  | { type: 'token.saved', data: Token }
  | { type: 'token.deleted', data: { id: string } }
  | { type: 'pluginData.saved', data: PluginData }

export function pluginDataKey({ pluginId, sceneId }: Pick<PluginData, 'pluginId' | 'sceneId'>): string {
  return `${pluginId}/${sceneId ?? ''}`
}

function byId<T extends { id: string }>(items: T[]): Record<string, T> {
  return Object.fromEntries(items.map(item => [item.id, item]))
}

/**
 * Applies an event from the server. Game master view and display both use
 * this, so they cannot disagree about what an event means.
 */
export function applyEvent(state: LiveState | null, event: LiveEvent): LiveState | null {
  if (event.type === 'snapshot') {
    const { campaign, folders, scenes, tokenImages, tokens, pluginData } = event.data
    return {
      campaign,
      folders: byId(folders),
      scenes: byId(scenes),
      tokenImages: byId(tokenImages),
      tokens: byId(tokens),
      pluginData: Object.fromEntries(pluginData.map(item => [pluginDataKey(item), item])),
    }
  }
  if (!state) {
    return state
  }
  switch (event.type) {
    case 'campaign.saved':
      state.campaign = event.data
      break
    case 'folder.saved':
      state.folders[event.data.id] = event.data
      break
    case 'folder.deleted':
      delete state.folders[event.data.id]
      break
    case 'scene.saved':
      state.scenes[event.data.id] = event.data
      break
    case 'scene.deleted':
      delete state.scenes[event.data.id]
      if (state.campaign.liveSceneId === event.data.id) {
        state.campaign.liveSceneId = null
      }
      for (const token of Object.values(state.tokens)) {
        if (token.sceneId === event.data.id) {
          delete state.tokens[token.id]
        }
      }
      for (const [key, { sceneId }] of Object.entries(state.pluginData)) {
        if (sceneId === event.data.id) {
          delete state.pluginData[key]
        }
      }
      break
    case 'tokenImage.saved':
      state.tokenImages[event.data.id] = event.data
      break
    case 'tokenImage.deleted':
      delete state.tokenImages[event.data.id]
      break
    case 'token.saved':
      state.tokens[event.data.id] = event.data
      break
    case 'token.deleted':
      delete state.tokens[event.data.id]
      break
    case 'pluginData.saved':
      state.pluginData[pluginDataKey(event.data)] = event.data
      break
  }
  return state
}

export function scenesByName(state: LiveState): Scene[] {
  return Object.values(state.scenes).sort((a, b) => byName.compare(a.name, b.name))
}

export function tokensOfScene(state: LiveState, sceneId: string): Token[] {
  return Object.values(state.tokens).filter(token => token.sceneId === sceneId)
}
