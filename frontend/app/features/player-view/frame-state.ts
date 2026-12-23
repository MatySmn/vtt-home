import { campaignPath } from '~/lib/api'
import { saveChange } from '~/lib/pending-changes'
import type { Frame, Scene } from '~/lib/types'

/** The frame while the game master drags it. It is saved on release. */
export const draggedFrame = ref<Frame | null>(null)

export function saveFrame(scene: Scene, frame: Frame) {
  saveChange('scenes', scene, `${campaignPath(scene.campaignId)}/scenes/${scene.id}/frame`, { frame }, frame)
}
