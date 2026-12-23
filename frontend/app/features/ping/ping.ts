import type { MapApi, MapPointer } from '~/plugin-api/types'

/**
 * Shows a point to everyone looking at the scene. The server echoes the ping
 * back, so the sender draws it the same way as everyone else.
 */
export function ping(pointer: MapPointer, map: MapApi) {
  if (map.scene) {
    useLiveStore().sendPing(map.scene.id, pointer.world)
  }
}
