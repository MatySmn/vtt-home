import { campaignPath } from '~/lib/api'
import { gridFromBox } from '~/lib/grid'
import type { GridBox } from '~/lib/grid'
import { saveChange } from '~/lib/pending-changes'
import type { Grid, Scene } from '~/lib/types'
import type { MapApi } from '~/plugin-api/types'

/** The alignment box while the grid tool is open; null otherwise. */
export const alignmentBox = ref<GridBox | null>(null)

export function saveGrid(scene: Scene, grid: Grid) {
  saveChange('scenes', scene, `${campaignPath(scene.campaignId)}/scenes/${scene.id}/grid`, { grid }, grid)
}

/** Saves the grid shown by the alignment box and closes the grid tool. */
export function applyAlignment(map: MapApi) {
  const scene = map.scene
  const box = alignmentBox.value
  if (scene && box) {
    saveGrid(scene, gridFromBox(box, scene.grid.visible))
  }
  useEditorStore().toolId = 'select'
}
