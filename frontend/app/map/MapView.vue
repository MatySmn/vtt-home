<script setup lang="ts">
import { Container, Sprite } from 'pixi.js'
import { fileUrl } from '~/lib/api'
import { isTyping } from '~/lib/typing'
import type { Point, Scene, Size } from '~/lib/types'
import type { LayerInstance, MapApi, MapPointer, MapTool, MapViewKind, PointerDrag } from '~/plugin-api/types'
import { attachInput } from './input'
import { createRenderer } from './renderer'
import type { Renderer } from './renderer'
import { NO_INSETS, degreesToRadians, fitRect, lerpCamera, panBy, screenToWorld, usableInsets, worldToScreen, zoomAt } from './camera'
import type { Camera, Insets } from './camera'
import { loadTexture } from './textures'
import { displayAspect, frameRect } from '~/features/player-view/frame'
import { isEnabled, settingValue } from '~/plugin-api/host'
import { LONG_PRESS_MS } from './input'

const props = withDefaults(defineProps<{
  view: MapViewKind
  campaignId: string
  scene: Scene | null
  /** Space kept clear when fitting the map, e.g. for floating panels. */
  insets?: Insets
}>(), { insets: () => NO_INSETS })

const { t } = useI18n()
const live = useLiveStore()
const editor = useEditorStore()
const { $pluginHost } = useNuxtApp()

const EASE_MS = 300
const MAP_RETRY_MS = 5000

const element = ref<HTMLElement>()
const camera = shallowRef<Camera>({ x: 0, y: 0, scale: 1, rotation: 0 })
const viewport = shallowRef<Size>({ width: 1, height: 1 })
const cameraListeners = new Set<() => void>()
const layers = $pluginHost.layers.filter(layer => layer.views.includes(props.view))
const campaignSettings = () => live.state?.campaign.settings
const activeTool = computed<MapTool | undefined>(() => {
  const tool = props.view === 'gm' ? $pluginHost.tools.find(candidate => candidate.id === editor.toolId) : undefined
  return tool && isEnabled($pluginHost, campaignSettings(), tool.pluginId) ? tool : undefined
})
/** Where a long press is charging, for the ring that fills while holding. */
const pressing = ref<Point | null>(null)

let renderer: Renderer | null = null
let mapImage: Container | null = null
/** Counts the maps to show, so a slow image cannot replace a newer one. */
let mapRequest = 0
let disposed = false
/** Counts how often a tool was started. */
let toolRun = 0
/** The tool run in which the current press began. */
let pressRun = 0
const instances: LayerInstance[] = []
const scope = effectScope()
let detachInput: (() => void) | null = null

const api: MapApi = {
  view: props.view,
  get campaignId() { return props.campaignId },
  get scene() { return props.scene },
  get state() { return live.state },
  get camera() { return camera.value },
  get viewport() { return viewport.value },
  get insets() { return props.insets },
  setting: (pluginId, key) => settingValue($pluginHost, campaignSettings(), pluginId, key),
  screenToWorld: point => screenToWorld(camera.value, viewport.value, point),
  worldToScreen: point => worldToScreen(camera.value, viewport.value, point),
  clientToWorld(clientX, clientY) {
    const rect = element.value?.getBoundingClientRect()
    if (!rect || clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
      return null
    }
    return api.screenToWorld({ x: clientX - rect.left, y: clientY - rect.top })
  },
  requestRender: () => renderer?.requestRender(),
  animate: (durationMs, frame) => renderer?.animate(durationMs, frame),
  onCameraChange(listener) {
    cameraListeners.add(listener)
    return () => cameraListeners.delete(listener)
  },
  zoomBy(factor) {
    const center = { x: viewport.value.width / 2, y: viewport.value.height / 2 }
    setCamera(zoomAt(camera.value, viewport.value, center, factor))
  },
  fitMap() {
    const target = mapCamera()
    if (target) {
      setCamera(target)
    }
  },
}

/** The camera that shows the whole map, and the whole player view frame where it reaches past the map. */
function mapCamera(): Camera | null {
  if (!props.scene) {
    return null
  }
  const { mapWidth, mapHeight, frame, rotation } = props.scene
  const shown = frameRect(frame, displayAspect(live.displays), rotation)
  const x = Math.min(0, shown.x)
  const y = Math.min(0, shown.y)
  const area = { x, y, width: Math.max(mapWidth, shown.x + shown.width) - x, height: Math.max(mapHeight, shown.y + shown.height) - y }
  return fitRect(viewport.value, area, usableInsets(viewport.value, props.insets), degreesToRadians(rotation))
}

function setCamera(next: Camera) {
  camera.value = next
  if (!renderer) {
    return
  }
  const origin = worldToScreen(next, viewport.value, { x: 0, y: 0 })
  renderer.world.scale.set(next.scale)
  renderer.world.rotation = next.rotation
  renderer.world.position.set(origin.x, origin.y)
  cameraListeners.forEach(listener => listener())
  renderer.requestRender()
}

/** The camera of a display shows exactly the frame the game master set. */
function displayCamera(): Camera | null {
  if (!props.scene) {
    return null
  }
  const aspect = viewport.value.width / viewport.value.height
  const { frame, rotation } = props.scene
  return fitRect(viewport.value, frameRect(frame, aspect, rotation), NO_INSETS, degreesToRadians(rotation))
}

function easeTo(target: Camera | null) {
  if (!target) {
    return
  }
  const from = camera.value
  api.animate(EASE_MS, t => setCamera(lerpCamera(from, target, 1 - (1 - t) ** 3)))
}

function removeMap() {
  mapImage?.destroy({ children: true, texture: true, textureSource: true })
  mapImage = null
}

async function showMap(scene: Scene | null) {
  const request = ++mapRequest
  if (!renderer) {
    return
  }
  removeMap()
  renderer.world.visible = false
  renderer.requestRender()
  if (!scene) {
    return
  }
  const outdated = () => disposed || request !== mapRequest
  const load = () => loadTexture(fileUrl(props.campaignId, scene.id)).catch(() => null)
  let texture = await load()
  // Nobody may be around to reload a shared display, so it keeps trying.
  while (!texture && !outdated()) {
    await new Promise(resolve => setTimeout(resolve, MAP_RETRY_MS))
    texture = outdated() ? null : await load()
  }
  if (!texture || outdated()) {
    texture?.destroy(true)
    return
  }
  const sprite = new Sprite(texture)
  sprite.setSize(scene.mapWidth, scene.mapHeight)
  mapImage = new Container({ children: [sprite] })
  renderer.world.addChildAt(mapImage, 0)
  renderer.world.visible = true
  renderer.requestRender()
}

function resize(size: Size) {
  // A map fitted while the page was hidden has no room; fit it again once there is some.
  const { top, right, bottom, left } = usableInsets(viewport.value, props.insets)
  const hadNoRoom = viewport.value.width <= left + right || viewport.value.height <= top + bottom
  viewport.value = size
  if (props.view === 'display') {
    const target = displayCamera()
    if (target) {
      setCamera(target)
    }
  }
  else if (hadNoRoom) {
    api.fitMap()
  }
  else {
    setCamera(camera.value)
  }
}

function pointerFrom(event: PointerEvent | MouseEvent): MapPointer {
  const rect = element.value!.getBoundingClientRect()
  const screen: Point = { x: event.clientX - rect.left, y: event.clientY - rect.top }
  return { screen, world: api.screenToWorld(screen), altKey: event.altKey, shiftKey: event.shiftKey }
}

/** Gives the map keyboard focus. The focus ring only shows if it was already visible elsewhere. */
function focusMap(focusVisible = false) {
  // focusVisible is newer than TypeScript's DOM types.
  element.value?.focus({ preventScroll: true, focusVisible } as FocusOptions)
}

/** Drops the rest of a drag once the tool restarts, so it cannot reach another tool or scene. */
function untilRestart(drag: PointerDrag): PointerDrag {
  const run = toolRun
  const ifRunning = <T extends unknown[]>(call: (...args: T) => void) => (...args: T) => {
    if (run === toolRun) {
      call(...args)
    }
  }
  return { ...drag, move: ifRunning(drag.move), end: ifRunning(drag.end), cancel: ifRunning(drag.cancel) }
}

function listenToInput(host: HTMLElement) {
  detachInput = attachInput(host, {
    pointer: pointerFrom,
    pointerDown(pointer) {
      focusMap()
      pressRun = toolRun
      const drag = activeTool.value?.onPointerDown?.(pointer, api)
      return drag && untilRestart(drag)
    },
    canLongPress: () => Boolean(activeTool.value?.onLongPress),
    longPress(pointer) {
      // A tool or scene that started during the press gets nothing of it.
      if (pressRun === toolRun) {
        activeTool.value?.onLongPress?.(pointer, api)
      }
    },
    pressing: point => (pressing.value = point),
    hover: pointer => activeTool.value?.onHover?.(pointer, api),
    pan: (dx, dy) => setCamera(panBy(camera.value, dx, dy)),
    zoomAt: (point, factor) => setCamera(zoomAt(camera.value, viewport.value, point, factor)),
  })
}

function onKeyDown(event: KeyboardEvent) {
  if (activeTool.value?.onKeyDown?.(event, api)) {
    event.preventDefault()
  }
}

onMounted(async () => {
  const host = element.value!
  const created = await createRenderer(host, () => setCamera(camera.value))
  if (disposed) {
    created.destroy()
    return
  }
  renderer = created
  viewport.value = { width: host.clientWidth, height: host.clientHeight }
  scope.run(() => {
    for (const layer of layers) {
      const instance = layer.create(api)
      instances.push(instance)
      ;(layer.space === 'world' ? created.world : created.screen).addChild(instance.container)
      // Layers of plugins the campaign switched off stay hidden.
      watchEffect(() => {
        instance.container.visible = isEnabled($pluginHost, campaignSettings(), layer.pluginId)
        api.requestRender()
      })
    }
    const resizeObserver = new ResizeObserver(() => resize({ width: host.clientWidth, height: host.clientHeight }))
    resizeObserver.observe(host)
    onScopeDispose(() => resizeObserver.disconnect())
    watch(() => props.scene?.id, async () => {
      if (props.view === 'gm') {
        api.fitMap()
      }
      else {
        const target = displayCamera()
        if (target) {
          setCamera(target)
        }
      }
      await showMap(props.scene)
    }, { immediate: true })
    if (props.view === 'display') {
      watch([() => props.scene?.frame, () => props.scene?.rotation], () => easeTo(displayCamera()), { deep: true })
    }
    else {
      watch(() => props.scene?.rotation, () => easeTo(mapCamera()))
      watch([activeTool, () => props.scene?.id], ([tool], [previous]) => {
        // Tools also start over for another scene, so nothing of the last one stays.
        toolRun++
        previous?.onDeactivate?.(api)
        tool?.onActivate?.(api)
        // The keys of the new tool work right away, not only after a click on the map.
        const focused = document.activeElement
        // The panel of the last tool closes, so its fields lose the focus anyway.
        const typing = isTyping(focused)
        if (previous && previous !== tool && (!typing || focused?.closest('.tool-panel'))) {
          focusMap(!typing && focused?.matches(':focus-visible'))
        }
      }, { immediate: true })
    }
  })
  if (props.view === 'gm') {
    listenToInput(host)
    editor.map = api
  }
})

onBeforeUnmount(() => {
  disposed = true
  activeTool.value?.onDeactivate?.(api)
  scope.stop()
  detachInput?.()
  instances.forEach(instance => instance.destroy?.())
  removeMap()
  renderer?.destroy()
  if (editor.map === api) {
    editor.map = null
  }
})
</script>

<template>
  <div
    ref="element"
    class="map-view"
    :class="view"
    :tabindex="view === 'gm' ? 0 : undefined"
    :role="view === 'gm' ? 'application' : 'img'"
    :aria-label="t('map.label')"
    @keydown="onKeyDown"
  >
    <svg
      v-if="pressing"
      class="charge"
      :style="{ left: `${pressing.x}px`, top: `${pressing.y}px`, '--duration': `${LONG_PRESS_MS}ms` }"
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="18" pathLength="100" />
    </svg>
  </div>
</template>

<style scoped>
.map-view {
  position: absolute;
  inset: 0;
  overflow: hidden;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

.map-view:focus-visible {
  outline: none;
  box-shadow: inset 0 0 0 2px var(--saffron-400);
}

.map-view :deep(canvas) {
  display: block;
}

/* Fills while the pointer is held still, until the ping fires. */
.charge {
  position: absolute;
  z-index: 1;
  width: 48px;
  height: 48px;
  translate: -50% -50%;
  rotate: -90deg;
  pointer-events: none;
  opacity: 0;
  animation: charge-appear var(--duration) linear forwards;
}

.charge circle {
  fill: none;
  stroke: var(--color-accent);
  stroke-width: 3;
  stroke-linecap: round;
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
  filter: drop-shadow(0 0 2px rgb(0 0 0 / 0.9)) drop-shadow(0 0 4px rgb(249 210 112 / 0.8));
  animation: charge-fill var(--duration) linear forwards;
}

@keyframes charge-appear {
  0%,
  30% {
    opacity: 0;
  }
  40%,
  100% {
    opacity: 1;
  }
}

@keyframes charge-fill {
  0%,
  30% {
    stroke-dashoffset: 100;
  }
  100% {
    stroke-dashoffset: 0;
  }
}
</style>
