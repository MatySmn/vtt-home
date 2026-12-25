import { api, campaignPath, uploadForm } from '~/lib/api'
import type { ImageSource } from '~/lib/api'
import { saveChange } from '~/lib/pending-changes'
import type { Campaign, Scene } from '~/lib/types'
import { markArrived } from '../folders/folders'
import { detectNewSceneGrid } from '../grid/detection'
import { displayAspect, turnedFrame } from '../player-view/frame'
import { attempt, optimistic } from '../optimistic'

/** Creates a scene from a map image. */
export function createScene(campaignId: string, source: ImageSource, folderId: string | null = null, signal?: AbortSignal): Promise<Scene> {
  return api.post<Scene>(`${campaignPath(campaignId)}/scenes`, uploadForm(source, folderId), signal)
}

/** Opens a scene that was just created, with the grid tool as the usual next step. */
export async function openNewScene(scene: Scene): Promise<void> {
  // The event with the new scene may arrive later, and an unknown scene would redirect to another one.
  const { state } = useLiveStore()
  if (state?.campaign.id === scene.campaignId) {
    state.scenes[scene.id] ??= scene
  }
  await navigateTo(`/campaigns/${scene.campaignId}/${scene.id}`)
  useEditorStore().toolId = 'grid'
  detectNewSceneGrid(scene)
  void markArrived(scene.id, true)
}

/** Creates a scene from each file, one after the other. Failed files are reported and skipped. */
export async function createScenes(campaignId: string, files: File[], folderId: string | null = null): Promise<void> {
  for (const file of files) {
    const scene = await attempt(() => createScene(campaignId, file, folderId))
    if (scene) {
      await openNewScene(scene)
    }
  }
}

export function renameScene(scene: Scene, name: string) {
  saveChange('scenes', scene, `${campaignPath(scene.campaignId)}/scenes/${scene.id}/name`, { name })
}

export function deleteScene(scene: Scene) {
  return attempt(() => api.delete(`${campaignPath(scene.campaignId)}/scenes/${scene.id}`))
}

/** Turns the map a quarter turn clockwise for everyone. The displays keep showing the same part of it. */
export function rotateScene(scene: Scene) {
  const rotation = (scene.rotation + 90) % 360
  const frame = turnedFrame(scene.frame, scene, displayAspect(useLiveStore().displays), rotation)
  saveChange('scenes', scene, `${campaignPath(scene.campaignId)}/scenes/${scene.id}/rotation`, { rotation, frame })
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
