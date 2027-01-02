import { savePluginData } from '~/lib/plugin-data'
import type { MapApi } from '~/plugin-api/types'
import type { Area, AreaStyle, CampaignData, SceneData, Shape } from './areas'

export const PLUGIN_ID = 'areas'

/** The size of the next area of each shape, in cells. */
const sizes = reactive<Record<Shape, number>>({ circle: 4, cone: 3, square: 2, line: 6 })

/** How the next area looks. */
export const nextStyle = reactive<Omit<AreaStyle, 'size'>>({ shape: 'circle', width: 1, direction: 0, color: '#f0442c', hidden: false })

export function styleOfNext(): AreaStyle {
  return { ...nextStyle, size: sizes[nextStyle.shape] }
}

/** Remembers how an area looks, so the next one starts the same. */
export function setNextStyle({ size, ...style }: Partial<AreaStyle>) {
  Object.assign(nextStyle, style)
  if (size !== undefined) {
    sizes[nextStyle.shape] = size
  }
}

/** Whether the next press places an area. Otherwise the tool edits the areas on the map. */
export const placing = ref(false)
export const selectedId = ref<string | null>(null)
/** The area under the mouse, which shows its handle. */
export const hoveredId = ref<string | null>(null)

export interface Draft {
  area: Area
  /** It hangs on the pointer and is not placed yet. */
  waiting: boolean
}

/** An area that is being placed, drawn, moved or resized. It replaces the saved one with the same ID. */
export const draft = shallowRef<Draft | null>(null)

type SceneMap = Pick<MapApi, 'campaignId' | 'scene' | 'state' | 'sceneData' | 'campaignData'>

const hiddenByScene = (map: SceneMap) => (map.campaignData(PLUGIN_ID) as CampaignData | undefined)?.hidden ?? {}

/** The areas of the scene. The shared display only knows the visible ones. */
export function areasOn(map: SceneMap): Area[] {
  const visible = (map.sceneData(PLUGIN_ID) as SceneData | undefined)?.areas ?? []
  return [...visible, ...(map.scene && hiddenByScene(map)[map.scene.id]) ?? []]
}

export function saveAreas(map: SceneMap, areas: Area[]) {
  if (!map.scene) {
    return
  }
  const sceneId = map.scene.id
  const visible = areas.filter(area => !area.hidden)
  savePluginData(map.campaignId, { pluginId: PLUGIN_ID, sceneId, data: { areas: visible } satisfies SceneData })
  // Scenes that were deleted in the meantime drop out.
  const others = Object.entries(hiddenByScene(map)).filter(([id]) => id !== sceneId && map.state?.scenes[id])
  const hidden = areas.filter(area => area.hidden)
  savePluginData(map.campaignId, { pluginId: PLUGIN_ID, sceneId: null, data: { hidden: Object.fromEntries([...others, [sceneId, hidden]]) } satisfies CampaignData })
}

/** Adds an area, or replaces the one with the same ID. */
export function saveArea(map: SceneMap, area: Area) {
  const areas = areasOn(map)
  saveAreas(map, areas.some(({ id }) => id === area.id) ? areas.map(other => (other.id === area.id ? area : other)) : [...areas, area])
}

export function removeArea(map: SceneMap, id: string) {
  saveAreas(map, areasOn(map).filter(area => area.id !== id))
  if (selectedId.value === id) {
    selectedId.value = null
  }
  hoveredId.value = null
}

/** Starts placing an area of this shape. */
export function startPlacing(shape: Shape) {
  reset()
  setNextStyle({ shape })
  placing.value = true
}

/** Back to editing, with nothing selected. */
export function reset() {
  placing.value = false
  selectedId.value = null
  hoveredId.value = null
  draft.value = null
}

/** Escape leaves placing first, then the selection, then the tool. */
export function stepBack() {
  if (placing.value || selectedId.value) {
    reset()
  }
  else {
    useEditorStore().toolId = 'select'
  }
}
