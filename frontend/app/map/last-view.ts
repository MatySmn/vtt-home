import type { Scene } from '~/lib/types'
import { degreesToRadians } from './camera'
import type { Camera } from './camera'

/** How the game master left the map for another page, such as the settings. */
let lastView: { sceneId: string, camera: Camera } | null = null

export function rememberView(sceneId: string, camera: Camera) {
  lastView = { sceneId, camera }
}

/** The view to return to, or null for another scene. It counts only once, so switching scenes still fits the map. */
export function takeView(scene: Scene): Camera | null {
  const view = lastView
  lastView = null
  // The map may have been turned in the meantime.
  return view?.sceneId === scene.id ? { ...view.camera, rotation: degreesToRadians(scene.rotation) } : null
}
