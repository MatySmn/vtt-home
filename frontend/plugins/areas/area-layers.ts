import { Container, Graphics, Text } from 'pixi.js'
import { tokensOfScene } from '~/lib/live-state'
import { cellPitch } from '~/lib/cells'
import { themeColor } from '~/map/colors'
import { drawHandle } from '~/map/handles'
import type { MapApi, MapLayer } from '~/plugin-api/types'
import { areaHandle, areaOutline, hitsToken, sizeLabel } from './areas'
import type { Area } from './areas'
import { AREA_TOOL_ID } from './area-tool'
import { areasOn, draft, hoveredId, PLUGIN_ID, selectedId } from './areas-state'

const INK = 0x000000
const HIDDEN_ALPHA = 0.5
const WAITING_ALPHA = 0.55
const FILL_ALPHA = 0.28
const EDGE_WIDTH_PX = { gm: 2.5, display: 3.5 }
/** From the edge inwards the color gets lighter, so areas look soft without hiding the map. */
const GLOW = [{ width: 22, alpha: 0.07 }, { width: 14, alpha: 0.08 }, { width: 7, alpha: 0.1 }]
const LABEL_PADDING_PX = 6
const LABEL_DISTANCE_PX = 20

/** The areas with the one that is being changed at its new place. */
function shownAreas(map: MapApi): Area[] {
  const areas = areasOn(map)
  const changed = map.view === 'gm' ? draft.value?.area : undefined
  if (!changed) {
    return areas
  }
  return areas.some(area => area.id === changed.id) ? areas.map(area => (area.id === changed.id ? changed : area)) : [...areas, changed]
}

/** The area the game master is working with. */
function focusedArea(areas: Area[]): Area | undefined {
  const id = draft.value?.area.id ?? selectedId.value ?? hoveredId.value
  return areas.find(area => area.id === id)
}

/**
 * Draws the areas below the tokens, for the game master and on the shared
 * display. While placing them, the game master sees which tokens they hit.
 */
export const areaLayer: MapLayer = {
  id: 'areas',
  order: 150,
  views: ['gm', 'display'],
  space: 'world',
  create(map) {
    const editor = useEditorStore()
    const shapes = new Container<Graphics>()
    // Below the tokens, so the rings leave their numbers readable.
    const hits = new Graphics()
    const container = new Container({ children: [shapes, hits] })

    const drawArea = (graphics: Graphics, area: Area) => {
      const px = 1 / map.camera.scale
      const outline = areaOutline(area, map.scene!.grid)
      const { color } = area
      const edge = EDGE_WIDTH_PX[map.view]
      graphics.poly(outline).fill({ color, alpha: FILL_ALPHA })
      GLOW.forEach(({ width, alpha }) => graphics.poly(outline).stroke({ width: width * px, color, alpha, alignment: 1, join: 'round' }))
      graphics.poly(outline).stroke({ width: (edge / 2 + 1.5) * px, color: INK, alpha: 0.4, alignment: 0, join: 'round' })
      graphics.poly(outline).stroke({ width: edge * px, color, join: 'round' })
      const waiting = draft.value?.waiting && draft.value.area.id === area.id
      graphics.alpha = waiting ? WAITING_ALPHA : area.hidden ? HIDDEN_ALPHA : 1
    }

    const drawHits = (area: Area) => {
      const { grid, id } = map.scene!
      const px = 1 / map.camera.scale
      const outline = areaOutline(area, grid)
      const pitch = cellPitch(grid)
      for (const token of tokensOfScene(map.state!, id).filter(token => hitsToken(outline, token, grid))) {
        const radius = token.size * Math.min(pitch.width, pitch.height) / 2 + 2 * px
        hits.circle(token.x, token.y, radius).stroke({ width: 12 * px, color: area.color, alpha: 0.35 })
        hits.circle(token.x, token.y, radius).stroke({ width: 7 * px, color: INK, alpha: 0.5 })
        hits.circle(token.x, token.y, radius).stroke({ width: 4.5 * px, color: area.color })
      }
    }

    const draw = () => {
      const areas = map.scene ? shownAreas(map).filter(area => map.view === 'gm' || !area.hidden) : []
      shapes.children.slice(areas.length).forEach(child => child.destroy())
      areas.forEach((area, index) => drawArea((shapes.children[index] ?? shapes.addChild(new Graphics())).clear(), area))
      hits.clear()
      const focused = map.view === 'gm' && editor.toolId === AREA_TOOL_ID ? focusedArea(areas) : undefined
      if (focused) {
        drawHits(focused)
      }
      map.requestRender()
    }

    watch(
      () => [map.scene?.id, map.scene?.grid, map.scene && areasOn(map), map.state?.tokens, draft.value, selectedId.value, hoveredId.value, editor.toolId],
      draw,
      { deep: true, immediate: true },
    )
    let drawnScale = map.camera.scale
    const stopCameraListener = map.onCameraChange(() => {
      if (drawnScale !== map.camera.scale) {
        drawnScale = map.camera.scale
        draw()
      }
    })
    return { container, destroy: stopCameraListener }
  },
}

/** What the game master needs while placing areas: who is hit, the size, the selection and its handle. */
export const areaHelperLayer: MapLayer = {
  id: 'area-helpers',
  order: 310,
  views: ['gm'],
  space: 'screen',
  create(map) {
    const editor = useEditorStore()
    const { $i18n } = useNuxtApp()
    const graphics = new Graphics()
    const label = new Text({ text: '', style: { fontFamily: 'Signika Variable', fontSize: 13, fontWeight: '600' } })
    const container = new Container({ children: [graphics, label] })

    const drawLabel = (area: Area) => {
      const { x, y } = map.worldToScreen(areaHandle(area, map.scene!.grid))
      label.text = sizeLabel(area, String(map.setting(PLUGIN_ID, 'unit')), $i18n.locale.value, key => $i18n.t(`plugins.${PLUGIN_ID}.${key}`))
      label.style.fill = themeColor('espresso-50')
      label.visible = true
      const width = label.width + 2 * LABEL_PADDING_PX
      const height = label.height + LABEL_PADDING_PX
      const left = Math.min(map.viewport.width - width - 8, Math.max(8, x + LABEL_DISTANCE_PX))
      const top = Math.min(map.viewport.height - height - 8, Math.max(8, y - LABEL_DISTANCE_PX - height))
      graphics.roundRect(left, top, width, height, 4).fill({ color: INK, alpha: 0.78 })
      label.position.set(left + LABEL_PADDING_PX, top + LABEL_PADDING_PX / 2)
    }

    const draw = () => {
      graphics.clear()
      label.visible = false
      if (map.scene && editor.toolId === AREA_TOOL_ID) {
        const areas = shownAreas(map)
        const changed = draft.value
        const focused = focusedArea(areas)
        const saffron = themeColor('saffron-500')
        for (const area of areas.filter(({ id }) => id === selectedId.value)) {
          const outline = areaOutline(area, map.scene.grid).map(point => map.worldToScreen(point))
          graphics.poly(outline).stroke({ width: 4, color: INK, alpha: 0.5 }).poly(outline).stroke({ width: 2, color: saffron })
        }
        if (focused && !changed?.waiting) {
          drawHandle(graphics, map, areaHandle(focused, map.scene.grid), saffron)
        }
        if (changed && !changed.waiting) {
          drawLabel(changed.area)
        }
      }
      map.requestRender()
    }

    watch(
      () => [editor.toolId, map.scene?.grid, map.scene && areasOn(map), draft.value, selectedId.value, hoveredId.value, $i18n.locale.value],
      draw,
      { deep: true, immediate: true },
    )
    return { container, destroy: map.onCameraChange(draw) }
  },
}
