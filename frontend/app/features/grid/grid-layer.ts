import { Graphics } from 'pixi.js'
import type { StrokeInput } from 'pixi.js'
import { ALIGN_BOX_CELLS, positiveModulo } from '~/lib/grid'
import type { GridBox } from '~/lib/grid'
import type { Rect } from '~/lib/types'
import { themeColor } from '~/map/colors'
import { corners, dimOutside, drawHandle, screenRect } from '~/map/handles'
import type { MapApi, MapLayer } from '~/plugin-api/types'
import { alignmentBox } from './grid-state'

// Finer grids would only fill the map with lines.
const MIN_CELL_SIZE = 4
const OUTER_DIM_ALPHA = 0.55
// Just enough for the saffron lines to show on snow and other bright ground.
const INNER_DIM_ALPHA = 0.2
// All corners can be dragged; two handles are enough to show it.
const HANDLE_CORNERS = [0, 2]
const INK = 0x000000
const PAPER = 0xffffff

/** Draws the grid lines over the map. While aligning, the layer below shows the new grid instead. */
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
      const shown = map.view === 'gm' ? !alignmentBox.value : map.setting('core.grid', 'showOnDisplay')
      if (scene?.grid.visible && shown) {
        const { cellWidth, cellHeight, offsetX, offsetY } = scene.grid
        const area = { x: 0, y: 0, width: scene.mapWidth, height: scene.mapHeight }
        drawGrid(graphics, area, { x: offsetX, y: offsetY, width: cellWidth, height: cellHeight }, { color: INK, alpha: 0.45, pixelLine: true })
      }
      map.requestRender()
    }

    watch(
      () => [map.scene?.id, map.scene?.grid, Boolean(alignmentBox.value), map.setting('core.grid', 'showOnDisplay')],
      draw,
      { deep: true, immediate: true },
    )
    return { container: graphics }
  },
}

/** Draws the lines of a grid inside an area. The cell can be any cell of the grid. */
function drawGrid(graphics: Graphics, area: Rect, cell: Rect, style: StrokeInput) {
  if (Math.min(cell.width, cell.height) < MIN_CELL_SIZE) {
    return
  }
  const right = area.x + area.width
  const bottom = area.y + area.height
  for (let lineX = area.x + positiveModulo(cell.x - area.x, cell.width); lineX <= right; lineX += cell.width) {
    graphics.moveTo(lineX, area.y).lineTo(lineX, bottom)
  }
  for (let lineY = area.y + positiveModulo(cell.y - area.y, cell.height); lineY <= bottom; lineY += cell.height) {
    graphics.moveTo(area.x, lineY).lineTo(right, lineY)
  }
  graphics.stroke(style)
}

function drawAlignment(graphics: Graphics, map: MapApi, box: GridBox) {
  const scene = map.scene
  if (!scene) {
    return
  }
  const saffron = themeColor('saffron-500')
  const rect = screenRect(map, box)
  const cellWidth = rect.width / ALIGN_BOX_CELLS
  const cellHeight = rect.height / ALIGN_BOX_CELLS
  dimOutside(graphics, map, box, OUTER_DIM_ALPHA)
  graphics.rect(rect.x, rect.y, rect.width, rect.height).fill({ color: INK, alpha: INNER_DIM_ALPHA })
  // The rest of the new grid, to check it at the far corners of the map.
  if (scene.grid.visible) {
    const area = screenRect(map, { x: 0, y: 0, width: scene.mapWidth, height: scene.mapHeight })
    drawGrid(graphics, area, { x: rect.x, y: rect.y, width: cellWidth, height: cellHeight }, { width: 1, color: PAPER, alpha: 0.3 })
  }
  // Thin and without a dark edge, which would look like the black lines printed on the map.
  for (let line = 0; line <= ALIGN_BOX_CELLS; line++) {
    const x = rect.x + line * cellWidth
    const y = rect.y + line * cellHeight
    graphics.moveTo(x, rect.y).lineTo(x, rect.y + rect.height)
    graphics.moveTo(rect.x, y).lineTo(rect.x + rect.width, y)
  }
  graphics.stroke({ width: 2, color: saffron })
  HANDLE_CORNERS.forEach(corner => drawHandle(graphics, map, corners(box)[corner]!, saffron))
}

/** The box over 3 × 3 cells that the game master fits to the map. The rest of the map is dimmed. */
export const alignmentBoxLayer: MapLayer = {
  id: 'grid-alignment-box',
  order: 900,
  views: ['gm'],
  space: 'screen',
  create(map: MapApi) {
    const graphics = new Graphics()

    const draw = () => {
      graphics.clear()
      if (alignmentBox.value) {
        drawAlignment(graphics, map, alignmentBox.value)
      }
      map.requestRender()
    }

    watch(() => [alignmentBox.value, map.scene?.grid.visible], draw, { deep: true, immediate: true })
    return { container: graphics, destroy: map.onCameraChange(draw) }
  },
}
