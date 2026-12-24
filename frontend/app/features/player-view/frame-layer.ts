import { Container, Graphics, Text } from 'pixi.js'
import { themeColor } from '~/map/colors'
import { dimOutside, drawHandles, drawOutline, screenRect } from '~/map/handles'
import type { MapApi, MapLayer } from '~/plugin-api/types'
import { alignmentBox } from '../grid/grid-state'
import { displayAspect, frameRect } from './frame'
import { draggedFrame } from './frame-state'
import { FRAME_TOOL_ID } from './frame-tool'

const LABEL_INSET_PX = 8
const LABEL_PADDING_PX = 6
const INK = 0x000000
const DIM_ALPHA = 0.5

/**
 * Shows the game master which part of the map the players see. With the
 * frame tool active, everything outside it is dimmed. It hides while the grid
 * is aligned, so its lines are not mistaken for grid lines.
 */
export const frameLayer: MapLayer = {
  id: 'player-view-frame',
  order: 300,
  views: ['gm'],
  space: 'screen',
  create(map: MapApi) {
    const live = useLiveStore()
    const editor = useEditorStore()
    const { $i18n } = useNuxtApp()
    const graphics = new Graphics()
    const label = new Text({ text: '', style: { fontFamily: 'Signika Variable', fontSize: 11, fontWeight: '600', letterSpacing: 0.8 } })
    const container = new Container({ children: [graphics, label] })

    const draw = () => {
      graphics.clear()
      const frame = alignmentBox.value ? null : draggedFrame.value ?? map.scene?.frame
      label.visible = Boolean(frame)
      if (frame) {
        const honey = themeColor('saffron-300')
        const editing = editor.toolId === FRAME_TOOL_ID
        const rect = frameRect(frame, displayAspect(live.displays), map.scene?.rotation)
        if (editing) {
          dimOutside(graphics, map, rect, DIM_ALPHA)
        }
        drawOutline(graphics, map, rect, honey, editing ? 3 : 2)
        if (editing) {
          drawHandles(graphics, map, rect, honey)
        }
        // A small dark tag inside the top-left corner, kept on screen when the corner is not.
        const { x, y } = screenRect(map, rect)
        label.text = $i18n.t('tools.frame').toUpperCase()
        label.style.fill = themeColor('saffron-200')
        const tagX = Math.max(x, 0) + LABEL_INSET_PX
        const tagY = Math.max(y, 0) + LABEL_INSET_PX
        graphics
          .roundRect(tagX, tagY, label.width + 2 * LABEL_PADDING_PX, label.height + LABEL_PADDING_PX, 4)
          .fill({ color: INK, alpha: 0.72 })
        label.position.set(tagX + LABEL_PADDING_PX, tagY + LABEL_PADDING_PX / 2)
      }
      map.requestRender()
    }

    watch(
      () => [Boolean(alignmentBox.value), draggedFrame.value, map.scene?.frame, map.scene?.rotation, live.displays, editor.toolId, $i18n.locale.value],
      draw,
      { deep: true, immediate: true },
    )
    const stopCameraListener = map.onCameraChange(draw)
    return { container, destroy: stopCameraListener }
  },
}
