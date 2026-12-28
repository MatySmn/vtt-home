<script setup lang="ts">
import MapView from '~/map/MapView.vue'
import { sceneKey } from '~/plugin-api/usePlugin'

const { t } = useI18n()
const route = useRoute()
const live = useLiveStore()

const IDLE_AFTER_MS = 2500
const VIEWPORT_DEBOUNCE_MS = 200

const key = route.params.key as string
const campaign = computed(() => live.state?.campaign)
const scene = computed(() => {
  const sceneId = campaign.value?.liveSceneId
  return (sceneId && live.state?.scenes[sceneId]) || null
})
provide(sceneKey, scene)
const pointerIdle = ref(false)
const offline = ref(false)
let idleTimer = 0
let viewportTimer = 0
let offlineTimer = 0
let wakeLock: WakeLockSentinel | null = null
let disconnect: (() => void) | null = null

function reportViewport() {
  live.sendViewport({ width: window.innerWidth, height: window.innerHeight })
}

function onResize() {
  clearTimeout(viewportTimer)
  viewportTimer = window.setTimeout(reportViewport, VIEWPORT_DEBOUNCE_MS)
}

// The cursor and the full-screen button hide when the mouse rests.
function onPointerMove() {
  pointerIdle.value = false
  clearTimeout(idleTimer)
  idleTimer = window.setTimeout(() => (pointerIdle.value = true), IDLE_AFTER_MS)
}

// Keeps the TV from going to sleep. Needs HTTPS or localhost, so failures are ignored.
async function keepAwake() {
  if (document.visibilityState === 'visible') {
    wakeLock = await navigator.wakeLock?.request('screen').catch(() => null) ?? null
  }
}

function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {})
  }
  else {
    document.documentElement.requestFullscreen().catch(() => {})
  }
}

watch(() => live.status, (status) => {
  if (status === 'open') {
    reportViewport()
  }
  clearTimeout(offlineTimer)
  if (status === 'reconnecting') {
    offlineTimer = window.setTimeout(() => (offline.value = true), 2000)
  }
  else {
    offline.value = false
  }
})

onMounted(() => {
  disconnect = live.connect(`/api/display/${encodeURIComponent(key)}/live`)
  window.addEventListener('resize', onResize)
  window.addEventListener('pointermove', onPointerMove)
  document.addEventListener('visibilitychange', keepAwake)
  onPointerMove()
  void keepAwake()
})

onBeforeUnmount(() => {
  disconnect?.()
  window.removeEventListener('resize', onResize)
  window.removeEventListener('pointermove', onPointerMove)
  document.removeEventListener('visibilitychange', keepAwake)
  clearTimeout(idleTimer)
  clearTimeout(viewportTimer)
  clearTimeout(offlineTimer)
  void wakeLock?.release()
})

useHead({ title: () => [campaign.value?.name, 'vtt-home'].filter(Boolean).join(' · ') })
</script>

<template>
  <div class="display" :class="{ 'pointer-idle': pointerIdle }">
    <div v-if="live.status === 'notFound'" class="center">
      <UiEmptyState icon="linkOff" :title="t('display.invalidTitle')" :text="t('display.invalidText')" />
    </div>

    <template v-else>
      <template v-if="scene">
        <MapView view="display" :campaign-id="scene.campaignId" :scene="scene" />
        <PluginOverlays view="display" />
      </template>
      <div v-else-if="campaign" class="center idle">
        <BrandMark :size="96" />
        <h1 class="campaign">
          {{ campaign.name }}
        </h1>
        <p class="waiting">
          {{ t('display.waiting') }}
        </p>
      </div>

      <div v-if="offline" class="offline" role="status">
        <UiIcon icon="wifiOff" :size="16" class="icon" />
        {{ t('connection.reconnecting') }}
      </div>
      <UiIconButton class="fullscreen" icon="fullscreen" :label="t('display.fullscreen')" tooltip="left" @click="toggleFullscreen" />
    </template>
  </div>
</template>

<style scoped>
.display {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: var(--color-map);
}

.pointer-idle {
  cursor: none;
}

.center {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  padding: var(--space-8);
  text-align: center;
}

.idle {
  gap: var(--space-4);
  background:
    radial-gradient(ellipse 60% 50% at 50% 40%, color-mix(in srgb, var(--saffron-500) 10%, transparent), transparent),
    var(--color-bg);
}

.campaign {
  font-size: clamp(28px, 4vw, 56px);
}

.waiting {
  color: var(--color-text-secondary);
  font-size: clamp(16px, 1.6vw, 24px);
}

.offline {
  position: absolute;
  top: var(--space-4);
  left: 50%;
  translate: -50% 0;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-4);
  border-radius: 999px;
  background: rgb(0 0 0 / 0.7);
  color: var(--color-text);
  font-size: var(--text-sm);
}

.icon {
  color: var(--warning);
}

.fullscreen {
  position: absolute;
  right: var(--space-4);
  bottom: var(--space-4);
  background: rgb(0 0 0 / 0.5);
  transition: opacity 0.3s;
}

.pointer-idle .fullscreen {
  opacity: 0;
  pointer-events: none;
}
</style>
