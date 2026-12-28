import { api, campaignPath } from '~/lib/api'
import { boxAround, gridFromBox, withGridType } from '~/lib/grid'
import type { GridBox } from '~/lib/grid'
import { saveChange } from '~/lib/pending-changes'
import type { Grid, GridType, Scene } from '~/lib/types'

const SAVE_DELAY_MS = 300

/** The alignment box while the grid tool is open; null otherwise. */
export const alignmentBox = ref<GridBox | null>(null)

/** The scene as it is now. Server events replace scene objects, so one kept for later may be outdated. */
function current(scene: Scene): Scene {
  return useLiveStore().state?.scenes[scene.id] ?? scene
}

function saveGrid(scene: Scene, grid: Grid) {
  const path = `${campaignPath(scene.campaignId)}/scenes/${scene.id}/grid`
  saveChange('scenes', scene, path, { grid }, () => api.put(path, grid))
}

/** The scene whose aligned grid is not saved yet. */
let unsavedScene: Scene | null = null
let saveTimer = 0

/** Changes the grid through the alignment box. The caller decides when to save it. */
export function align(scene: Scene, box: GridBox) {
  // A save still due from the arrow keys would send this change half done.
  clearTimeout(saveTimer)
  alignmentBox.value = box
  unsavedScene = scene
}

/** Switches between squares, hexagons and no grid in place. */
export function setGridType(scene: Scene, type: GridType) {
  if (alignmentBox.value) {
    align(scene, withGridType(alignmentBox.value, type))
    saveAlignment()
  }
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

/** Shows or hides the grid. Saves an unsaved alignment with it. */
export function setGridVisible(scene: Scene, visible: boolean) {
  clearTimeout(saveTimer)
  const box = unsavedScene && alignmentBox.value
  unsavedScene = null
  saveGrid(scene, box ? gridFromBox(box, visible) : { ...current(scene).grid, visible })
}

/** Returns a function that changes the grid later, unless it was aligned in another way by then. */
export function alignUnlessChanged(scene: Scene): (change: Partial<Grid>) => void {
  const before = { ...current(scene).grid }
  return (change) => {
    const now = useLiveStore().state?.scenes[scene.id]
    const changed = now && (['type', 'cellWidth', 'cellHeight', 'offsetX', 'offsetY'] as const).some(key => now.grid[key] !== before[key])
    if (now && !changed && unsavedScene?.id !== scene.id) {
      saveGrid(now, { ...now.grid, ...change })
    }
  }
}

/** Puts the box back on the grid after a rejected save or a change from another window. An unsaved alignment stays. */
export function followGrid(scene: Scene) {
  const box = alignmentBox.value
  if (box && !unsavedScene) {
    alignmentBox.value = boxAround(scene.grid, { x: box.x + box.width / 2, y: box.y + box.height / 2 })
  }
}
