import { api, campaignPath } from '~/lib/api'
import type { Frame, Scene } from '~/lib/types'
import { optimistic } from '../optimistic'

/** The frame while the game master drags it. It is saved on release. */
export const draggedFrame = ref<Frame | null>(null)

export function saveFrame(scene: Scene, frame: Frame): Promise<void> {
  return optimistic(
    () => {
      const previous = scene.frame
      scene.frame = frame
      return () => (scene.frame = previous)
    },
    () => api.put(`${campaignPath(scene.campaignId)}/scenes/${scene.id}/frame`, frame),
  )
}
