import { api, campaignPath, uploadForm } from '~/lib/api'
import type { Campaign, Scene } from '~/lib/types'
import { displayAspect, turnedFrame } from '../player-view/frame'
import { attempt, optimistic } from '../optimistic'

export const ACCEPTED_MAP_TYPES = 'image/png,image/jpeg,image/webp'

/** Creates a scene from a map image and opens it with the grid tool, the usual next step. */
export async function createScene(campaignId: string, file: File, folderId: string | null = null): Promise<void> {
  const scene = await attempt(() => api.post<Scene>(`${campaignPath(campaignId)}/scenes`, uploadForm(file, folderId)))
  if (scene) {
    await navigateTo(`/campaigns/${campaignId}/${scene.id}`)
    useEditorStore().toolId = 'grid'
  }
}

export function renameScene(scene: Scene, name: string) {
  return optimistic(
    () => {
      const previous = scene.name
      scene.name = name
      return () => (scene.name = previous)
    },
    () => api.put(`${campaignPath(scene.campaignId)}/scenes/${scene.id}/name`, { name }),
  )
}

export function deleteScene(scene: Scene) {
  return attempt(() => api.delete(`${campaignPath(scene.campaignId)}/scenes/${scene.id}`))
}

/** Turns the map a quarter turn clockwise for everyone. The displays keep showing the same part of it. */
export function rotateScene(scene: Scene) {
  const rotation = (scene.rotation + 90) % 360
  const frame = turnedFrame(scene.frame, scene, displayAspect(useLiveStore().displays), rotation)
  return optimistic(
    () => {
      const previous = { rotation: scene.rotation, frame: scene.frame }
      Object.assign(scene, { rotation, frame })
      return () => Object.assign(scene, previous)
    },
    () => api.put(`${campaignPath(scene.campaignId)}/scenes/${scene.id}/rotation`, { rotation, frame }),
  )
}

/** Shows a scene on the shared displays, or nothing with null. */
export function setLiveScene(campaign: Campaign, sceneId: string | null) {
  return optimistic(
    () => {
      const previous = campaign.liveSceneId
      campaign.liveSceneId = sceneId
      return () => (campaign.liveSceneId = previous)
    },
    () => api.put(`${campaignPath(campaign.id)}/live-scene`, { sceneId }),
  )
}
