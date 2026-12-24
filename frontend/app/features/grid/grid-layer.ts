import { Graphics } from 'pixi.js'
import { ALIGN_BOX_CELLS, gridFromBox, positiveModulo } from '~/lib/grid'
import { themeColor } from '~/map/colors'
import { drawHandles, screenRect } from '~/map/handles'
import type { MapApi, MapLayer } from '~/plugin-api/types'
import { alignmentBox } from './grid-state'

// Finer grids would only fill the map with lines.
const MIN_CELL_SIZE = 4
const INK = 0x000000

/** Draws the grid lines over the map, and the preview while aligning. */
export const gridLayer: MapLayer = {
  id: 'grid',
  order: 100,
  views: ['gm', 'display'],
  space: 'world',
  create(map: MapApi) {
    const graphics = new Graphics()

    const draw = () => {
      graphics.clear()
      const scene = map.scene
      const box = alignmentBox.value
      const grid = box ? gridFromBox(box, true) : scene?.grid
      const shown = map.view === 'gm' || map.setting('core.grid', 'showOnDisplay')
      if (!scene || !grid || (!box && (!grid.visible || !shown)) || Math.min(grid.cellWidth, grid.cellHeight) < MIN_CELL_SIZE) {
        map.requestRender()
        return
      }
      for (let x = positiveModulo(grid.offsetX, grid.cellWidth); x <= scene.mapWidth; x += grid.cellWidth) {
        graphics.moveTo(x, 0).lineTo(x, scene.mapHeight)
      }
      for (let y = positiveModulo(grid.offsetY, grid.cellHeight); y <= scene.mapHeight; y += grid.cellHeight) {
        graphics.moveTo(0, y).lineTo(scene.mapWidth, y)
      }
      graphics.stroke(box
        ? { color: themeColor('saffron-400'), alpha: 0.55, pixelLine: true }
        : { color: INK, alpha: 0.45, pixelLine: true })
      map.requestRender()
    }

    watch(
      () => [map.scene?.id, map.scene?.grid, alignmentBox.value, map.setting('core.grid', 'showOnDisplay')],
      draw,
      { deep: true, immediate: true },
    )
    return { container: graphics }
  },
}

/** The box over 3 × 3 cells that the game master draws to align the grid. */
export const alignmentBoxLayer: MapLayer = {
  id: 'grid-alignment-box',
  order: 900,
  views: ['gm'],
  space: 'screen',
  create(map: MapApi) {
    const graphics = new Graphics()

    const draw = () => {
      graphics.clear()
      const box = alignmentBox.value
      if (box) {
        const saffron = themeColor('saffron-500')
        const { x, y, width, height } = screenRect(map, box)
        graphics.rect(x, y, width, height).fill({ color: saffron, alpha: 0.08 })
        for (let line = 0; line <= ALIGN_BOX_CELLS; line++) {
          const lineX = x + (width * line) / ALIGN_BOX_CELLS
          const lineY = y + (height * line) / ALIGN_BOX_CELLS
          graphics.moveTo(lineX, y).lineTo(lineX, y + height).moveTo(x, lineY).lineTo(x + width, lineY)
        }
        graphics.stroke({ width: 4, color: INK, alpha: 0.4 }).stroke({ width: 2, color: saffron, alpha: 0.95 })
        drawHandles(graphics, map, box, saffron)
      }
      map.requestRender()
    }

    watch(alignmentBox, draw, { deep: true, immediate: true })
    return { container: graphics, destroy: map.onCameraChange(draw) }
  },
}
