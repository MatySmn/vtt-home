import { api, campaignPath } from '~/lib/api'
import { saveChange } from '~/lib/pending-changes'
import type { Frame, Scene } from '~/lib/types'
import { displayAspect, wholeMapFrame } from './frame'

/** The frame while the game master drags it. It is saved on release. */
export const draggedFrame = ref<Frame | null>(null)

export function saveFrame(scene: Scene, frame: Frame) {
  const path = `${campaignPath(scene.campaignId)}/scenes/${scene.id}/frame`
  saveChange('scenes', scene, path, { frame }, () => api.put(path, frame))
}

/** Spreads the player view over the whole map. */
export function showWholeMap(scene: Scene) {
  saveFrame(scene, wholeMapFrame(scene, displayAspect(useLiveStore().displays)))
}
