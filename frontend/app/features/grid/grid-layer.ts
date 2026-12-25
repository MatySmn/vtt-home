import { Graphics } from 'pixi.js'
import { cellCorners, gridLines } from '~/lib/cells'
import { boxCellSize, boxCells, boxOutline } from '~/lib/grid'
import type { GridBox } from '~/lib/grid'
import type { Grid, Point, Rect } from '~/lib/types'
import { themeColor } from '~/map/colors'
import { boundsOf, corners, drawHandle } from '~/map/handles'
import type { MapApi, MapLayer } from '~/plugin-api/types'
import { alignmentBox } from './grid-state'

// Finer grids would only fill the map with lines.
const MIN_CELL_SIZE = 4
/** Hexagons take three lines each, so many of them take long to draw. */
const MAX_HEXAGONS = 50_000
const OUTER_DIM_ALPHA = 0.55
// Just enough for the saffron lines to show on snow and other bright ground.
const INNER_DIM_ALPHA = 0.2
// The dimming on top makes these lines much weaker.
const PREVIEW_ALPHA = 0.8
// All corners can be dragged; two handles are enough to show it.
const HANDLE_CORNERS = [0, 2]
const INK = 0x000000
const PAPER = 0xffffff

/**
 * Draws the grid lines over the map. While aligning it shows the new grid
 * instead, to check it at the far corners of the map.
 */
export const gridLayer: MapLayer = {
  id: 'grid',
  order: 100,
  views: ['gm', 'display'],
  space: 'world',
  create(map: MapApi) {
    const graphics = new Graphics()

    /** Fine white lines would cover the map like a veil when zoomed out. */
    const hideVeil = () => {
      const box = alignmentBox.value
      const cell = box && boxCellSize(box)
      graphics.visible = !cell || Math.min(cell.width, cell.height) * map.camera.scale >= MIN_CELL_SIZE
    }

    const draw = () => {
      graphics.clear()
      const scene = map.scene
      const box = alignmentBox.value
      if (scene?.grid.visible && (map.view === 'gm' || map.setting('core.grid', 'showOnDisplay'))) {
        const grid = box ? boxCells(box).grid : scene.grid
        const area = { x: 0, y: 0, width: scene.mapWidth, height: scene.mapHeight }
        if (isDrawable(grid, area)) {
          for (const [from, to] of gridLines(grid, area)) {
            graphics.moveTo(from.x, from.y).lineTo(to.x, to.y)
          }
          graphics.stroke({ ...(box ? { color: PAPER, alpha: PREVIEW_ALPHA } : { color: INK, alpha: 0.45 }), pixelLine: true })
        }
      }
      hideVeil()
      map.requestRender()
    }

    watch(
      () => [map.scene?.id, map.scene?.grid, alignmentBox.value, map.setting('core.grid', 'showOnDisplay')],
      draw,
      { deep: true, immediate: true },
    )
    return { container: graphics, destroy: map.onCameraChange(hideVeil) }
  },
}

/** Whether the cells are big enough to tell apart and few enough to draw without a delay. */
function isDrawable(grid: Grid, area: Rect): boolean {
  // A hexagon covers three quarters of the box around it.
  const cells = (area.width * area.height) / (grid.cellWidth * grid.cellHeight * 0.75)
  return Math.min(grid.cellWidth, grid.cellHeight) >= MIN_CELL_SIZE && (grid.type === 'square' || cells <= MAX_HEXAGONS)
}

/** Darkens the whole screen except for a polygon, which may reach past the screen. */
function dimAround(graphics: Graphics, map: MapApi, polygon: Point[]) {
  const { width, height } = map.viewport
  const all = boundsOf([{ x: 0, y: 0 }, { x: width, y: height }, ...polygon])
  graphics.rect(all.x - 1, all.y - 1, all.width + 2, all.height + 2).fill({ color: INK, alpha: OUTER_DIM_ALPHA }).poly(polygon).cut()
}

function drawAlignment(graphics: Graphics, map: MapApi, box: GridBox) {
  const saffron = themeColor('saffron-500')
  const { grid, cells } = boxCells(box)
  const onScreen = (points: Point[]) => points.map(point => map.worldToScreen(point))
  const outline = onScreen(boxOutline(box))
  dimAround(graphics, map, outline)
  graphics.poly(outline).fill({ color: INK, alpha: INNER_DIM_ALPHA })
  // Thin and without a dark edge, which would look like the black lines printed on the map.
  cells.forEach(cell => graphics.poly(onScreen(cellCorners(grid, cell))))
  graphics.stroke({ width: 2, color: saffron })
  HANDLE_CORNERS.forEach(corner => drawHandle(graphics, map, corners(box)[corner]!, saffron))
}

/** The box over a few cells that the game master fits to the map. The rest of the map is dimmed. Without a grid there is nothing to fit. */
export const alignmentBoxLayer: MapLayer = {
  id: 'grid-alignment-box',
  order: 900,
  views: ['gm'],
  space: 'screen',
  create(map: MapApi) {
    const graphics = new Graphics()

    const draw = () => {
      graphics.clear()
      if (alignmentBox.value && alignmentBox.value.type !== 'none') {
        drawAlignment(graphics, map, alignmentBox.value)
      }
      map.requestRender()
    }

    watch(alignmentBox, draw, { deep: true, immediate: true })
    return { container: graphics, destroy: map.onCameraChange(draw) }
  },
}
