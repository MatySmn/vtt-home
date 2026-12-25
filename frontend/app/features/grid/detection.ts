import { ApiError, fileUrl } from '~/lib/api'
import type { Grid, Scene } from '~/lib/types'
import type { DetectedGrid } from './detect-grid'
import { alignUnlessChanged } from './grid-state'

/** The scenes whose maps are being searched for a grid. */
export const searching = ref(new Set<string>())

let queue: Promise<unknown> = Promise.resolve()

/**
 * Aligns the grid of a scene with the one printed on its map. Returns whether
 * one was found; otherwise the fallback applies, if any. If the game master
 * changes the grid during the search, that change stays.
 */
export async function detectSceneGrid(scene: Scene, fallback?: Partial<Grid>): Promise<boolean> {
  const align = alignUnlessChanged(scene)
  searching.value.add(scene.id)
  // One map at a time, because large ones take a lot of memory.
  const search = queue.then(() => searchMap(fileUrl(scene.campaignId, scene.id)))
  queue = search.catch(() => {})
  try {
    const grid = await search
    const change = grid ?? fallback
    if (change) {
      align(change)
    }
    return grid !== null
  }
  finally {
    searching.value.delete(scene.id)
  }
}

/** Aligns the grid of a new scene, unless the campaign switched that off. A map without a clear grid gets none. */
export function detectNewSceneGrid(scene: Scene): void {
  // Until the campaign is loaded, its settings are unknown.
  const loaded = useLiveStore().state?.campaign.id === scene.campaignId
  if (loaded && usePlugins().setting('core.grid', 'detect')) {
    detectSceneGrid(scene, { type: 'none' }).catch(() => {})
  }
}

function searchMap(url: string): Promise<DetectedGrid | null> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./detect-grid.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<DetectedGrid | null>) => {
      worker.terminate()
      resolve(event.data)
    }
    worker.onerror = () => {
      worker.terminate()
      reject(new ApiError('image_unreadable'))
    }
    worker.postMessage(url)
  })
}
