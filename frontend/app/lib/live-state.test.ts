import { describe, expect, it } from 'vitest'
import { applyEvent, scenesByName } from './live-state'
import type { LiveState } from './live-state'
import type { Scene, Token } from './types'

const scene: Scene = {
  id: 's1',
  campaignId: 'c1',
  name: 'Crypt',
  folderId: null,
  mapWidth: 1000,
  mapHeight: 800,
  grid: { type: 'square', cellWidth: 100, cellHeight: 100, offsetX: 0, offsetY: 0, visible: true },
  frame: { x: 500, y: 400, width: 1000 },
  rotation: 0,
}
const token: Token = { id: 't1', sceneId: 's1', imageId: 'i1', name: 'Goblin', x: 50, y: 50, size: 1, number: null, member: null, isPlayer: false }

function initialState(): LiveState {
  return applyEvent(null, {
    type: 'snapshot',
    data: {
      campaign: { id: 'c1', name: 'Test', liveSceneId: null, coverImageId: null, settings: {} },
      folders: [],
      scenes: [scene],
      tokenImages: [],
      tokens: [token],
      pluginData: [],
    },
  })!
}

describe('applyEvent', () => {
  it('builds the state from a snapshot', () => {
    const state = initialState()
    expect(state.scenes.s1).toEqual(scene)
    expect(state.tokens.t1).toEqual(token)
  })

  it('inserts and updates entities', () => {
    const state = initialState()
    applyEvent(state, { type: 'token.saved', data: { ...token, x: 150 } })
    applyEvent(state, { type: 'token.saved', data: { ...token, id: 't2' } })
    expect(state.tokens.t1!.x).toBe(150)
    expect(Object.keys(state.tokens)).toEqual(['t1', 't2'])
  })

  it('removes the tokens of a deleted scene', () => {
    const state = initialState()
    applyEvent(state, { type: 'scene.deleted', data: { id: 's1' } })
    expect(state.scenes).toEqual({})
    expect(state.tokens).toEqual({})
  })

  it('keeps the data of a plugin for the campaign apart from that of a scene', () => {
    const state = initialState()
    const [ofCampaign, ofScene] = [null, 's1'].map(sceneId => ({ pluginId: 'example', sceneId, data: { sceneId } }))
    applyEvent(state, { type: 'pluginData.saved', data: ofCampaign! })
    applyEvent(state, { type: 'pluginData.saved', data: ofScene! })
    expect(Object.values(state.pluginData)).toEqual([ofCampaign, ofScene])
    applyEvent(state, { type: 'scene.deleted', data: { id: 's1' } })
    expect(Object.values(state.pluginData)).toEqual([ofCampaign])
  })

  it('shows no scene to the players once the live scene is deleted', () => {
    const state = initialState()
    state.campaign.liveSceneId = 's1'
    applyEvent(state, { type: 'scene.deleted', data: { id: 's1' } })
    expect(state.campaign.liveSceneId).toBeNull()
  })

  it('ignores changes before the first snapshot', () => {
    expect(applyEvent(null, { type: 'token.saved', data: token })).toBeNull()
  })

  it('sorts scenes like the list in the side panel', () => {
    const state = initialState()
    for (const name of ['Level 10', 'level 2']) {
      applyEvent(state, { type: 'scene.saved', data: { ...scene, id: name, name } })
    }
    expect(scenesByName(state).map(({ name }) => name)).toEqual(['Crypt', 'level 2', 'Level 10'])
  })
})
