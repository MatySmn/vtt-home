import { api, campaignPath } from '~/lib/api'
import { gridFromBox } from '~/lib/grid'
import type { GridBox } from '~/lib/grid'
import type { Grid, Scene } from '~/lib/types'
import { optimistic } from '../optimistic'

const SAVE_DELAY_MS = 300

/** The alignment box while the grid tool is open; null otherwise. */
export const alignmentBox = ref<GridBox | null>(null)

/** The scene as it is now. Server events replace scene objects, so one kept for later may be outdated. */
function current(scene: Scene): Scene {
  return useLiveStore().state?.scenes[scene.id] ?? scene
}

let lastSave: Promise<unknown> = Promise.resolve()

function saveGrid(scene: Scene, grid: Grid): Promise<void> {
  return optimistic(
    () => {
      const previous = current(scene).grid
      current(scene).grid = grid
      return () => (current(scene).grid = previous)
    },
    () => {
      // One after the other: requests sent at the same time may arrive in any order.
      const send = () => api.put(`${campaignPath(scene.campaignId)}/scenes/${scene.id}/grid`, grid)
      lastSave = lastSave.then(send, send)
      return lastSave
    },
  )
}

/** The scene whose aligned grid is not saved yet. */
let unsavedScene: Scene | null = null
let saveTimer = 0

/** Changes the grid through the alignment box. The caller decides when to save it. */
export function align(scene: Scene, box: GridBox) {
  alignmentBox.value = box
  unsavedScene = scene
}

/** Saves the aligned grid if it changed. */
export function saveAlignment() {
  clearTimeout(saveTimer)
  if (unsavedScene) {
    setGridVisible(unsavedScene, current(unsavedScene).grid.visible)
  }
}

/** Saves the aligned grid once the changes pause, such as held arrow keys. */
export function saveAlignmentSoon() {
  clearTimeout(saveTimer)
  saveTimer = window.setTimeout(saveAlignment, SAVE_DELAY_MS)
}

/** Shows or hides the grid. Saves the box with it, which may be ahead of the grid in the scene. */
export function setGridVisible(scene: Scene, visible: boolean) {
  clearTimeout(saveTimer)
  unsavedScene = null
  if (alignmentBox.value) {
    saveGrid(scene, gridFromBox(alignmentBox.value, visible))
  }
}
