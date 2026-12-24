<script setup lang="ts">
import type { Component } from 'vue'
import { shouldStartGuide } from '~/features/guide/guide'
import { attempt } from '~/features/optimistic'
import { createScene, createScenes, openNewScene, rotateScene } from '~/features/scenes/scenes'
import { openTab, sceneTabs } from '~/features/scenes/scene-tabs'
import { placingImageId, stopPlacing } from '~/features/tokens/placement'
import { draggingFiles } from '~/lib/campaigns'
import { scenesInOrder } from '~/lib/live-state'
import { isTyping } from '~/lib/typing'
import MapView from '~/map/MapView.vue'

// Switching scenes keeps the page, its connection and its map renderer.
definePageMeta({ key: route => `campaign-${route.params.campaignId}` })


const { t } = useI18n()
const route = useRoute()
const live = useLiveStore()
const editor = useEditorStore()
const { tools } = usePlugins()

// The floating scene tabs, tool rail and side panel cover these edges of the map.
const mapInsets = computed(() => ({ top: 52, right: editor.sidePanelOpen ? 316 : 56, bottom: 8, left: 56 }))

const campaignId = computed(() => route.params.campaignId as string)
const sceneId = computed(() => route.params.sceneId as string | undefined)
const scene = computed(() => (sceneId.value && live.state?.scenes[sceneId.value]) || null)
const notFound = computed(() => live.status === 'notFound' || live.campaignDeleted)

const dropActive = ref(false)
const uploading = ref(false)

const disconnect = live.connect(`/api/campaigns/${campaignId.value}/live`)
onBeforeUnmount(disconnect)

watch(() => live.status, (status) => {
  if (status === 'unauthorized') {
    navigateTo({ path: '/login', query: { redirect: route.fullPath } })
  }
})

const hasScenes = computed(() => Boolean(live.state && scenesInOrder(live.state).length))

// Without a valid scene in the URL, open the first open tab. On the first visit
// in this browser, open the live scene or else the first one.
watch([() => live.state?.campaign.id, scene], () => {
  if (!live.state) {
    return
  }
  if (scene.value) {
    openTab(campaignId.value, scene.value.id)
    return
  }
  const tabs = sceneTabs(campaignId.value).value
  const state = live.state
  const fallback = tabs
    ? tabs.find(id => state.scenes[id])
    : state.campaign.liveSceneId ?? scenesInOrder(state)[0]?.id
  if (fallback !== sceneId.value) {
    navigateTo(`/campaigns/${campaignId.value}${fallback ? `/${fallback}` : ''}`, { replace: true })
  }
})

watch(sceneId, () => {
  editor.selectedTokenId = null
  stopPlacing()
})
onBeforeUnmount(stopPlacing)

const placingName = computed(() => (placingImageId.value && live.state?.tokenImages[placingImageId.value]?.name) || '')

async function upload(files: File[]) {
  uploading.value = true
  await createScenes(campaignId.value, files)
  uploading.value = false
}

async function addUrl(url: string) {
  await openNewScene(await createScene(campaignId.value, url))
}

function onDragOver(event: DragEvent) {
  if (draggingFiles(event)) {
    event.preventDefault()
    dropActive.value = true
  }
}

function onDragLeave(event: DragEvent) {
  if (!(event.currentTarget as Element).contains(event.relatedTarget as Node | null)) {
    dropActive.value = false
  }
}

function onDrop(event: DragEvent) {
  dropActive.value = false
  // The drop zone in the middle takes its own files.
  if (event.defaultPrevented) {
    return
  }
  event.preventDefault()
  const files = [...(event.dataTransfer?.files ?? [])]
  if (files.length && !uploading.value) {
    upload(files)
  }
}

// Tool shortcuts and view keys work anywhere on the page except while typing.
function onKeyDown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target) || document.querySelector('dialog[open]') || !scene.value) {
    return
  }
  if (event.key === 'Escape' && placingImageId.value) {
    stopPlacing()
    event.preventDefault()
    return
  }
  const tool = tools.value.find(candidate => candidate.shortcut?.toLowerCase() === event.key.toLowerCase())
  const view: Record<string, () => void> = {
    '+': () => editor.map?.zoomBy(1.25),
    '=': () => editor.map?.zoomBy(1.25),
    '-': () => editor.map?.zoomBy(0.8),
    '0': () => editor.map?.fitMap(),
    'r': () => scene.value && rotateScene(scene.value),
  }
  if (tool) {
    // After a key press, a button clicked before counts as focused by keyboard and would pass its focus ring on to the map.
    if (document.activeElement instanceof HTMLButtonElement) {
      document.activeElement.blur()
    }
    editor.toolId = tool.id
  }
  else if (view[event.key.toLowerCase()]) {
    view[event.key.toLowerCase()]!()
  }
  else {
    return
  }
  event.preventDefault()
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))

/** The guide, loaded only when it starts. */
const guide = shallowRef<Component | null>(null)

async function startGuide() {
  const module = await attempt(() => import('~/features/guide/GuideTour.vue'))
  guide.value = module?.default ?? null
}

function endGuide() {
  guide.value = null
}

let isGone = false
onBeforeUnmount(() => (isGone = true))
onMounted(async () => {
  const wanted = await shouldStartGuide()
  // The answer can come late. Whoever has started to work by then is left alone.
  const isBusy = hasScenes.value || document.querySelector('dialog[open]') || isTyping(document.activeElement)
  if (wanted && !isGone && !isBusy) {
    startGuide()
  }
})

useHead({ title: () => [scene.value?.name, live.state?.campaign.name, 'vtt-home'].filter(Boolean).join(' · ') })
</script>

<template>
  <div class="gm-view">
    <div v-if="notFound" class="center">
      <UiEmptyState icon="warning" :title="t('campaigns.notFound')">
        <NuxtLink to="/" class="link">
          {{ t('campaigns.all') }}
        </NuxtLink>
      </UiEmptyState>
    </div>

    <template v-else-if="live.state">
      <MapView view="gm" :campaign-id="campaignId" :scene="scene" :insets="mapInsets" />

      <!-- While the guide runs, its card stands here. -->
      <div v-if="!scene && hasScenes" v-show="!guide" class="center">
        <div class="center-card float">
          <UiIcon icon="map" :size="34" class="dim" />
          <h2>{{ t('scenes.noneOpenTitle') }}</h2>
          <p class="hint">
            {{ t('scenes.noneOpenText') }}
          </p>
        </div>
      </div>

      <div
        v-else-if="!scene"
        v-show="!guide"
        class="center upload"
        @dragover="onDragOver"
        @dragleave="onDragLeave"
        @drop="onDrop"
      >
        <div class="first-scene">
          <h2>{{ t('scenes.emptyTitle') }}</h2>
          <p v-if="uploading" class="hint" role="status">
            {{ t('scenes.uploading') }}
          </p>
          <ImagePicker v-else multiple :highlighted="dropActive" :load-url="addUrl" @files="upload" />
        </div>
      </div>

      <GmTopBar :campaign="live.state.campaign" :scene="scene" @guide="startGuide" />
      <!-- The guide points at the tools, also before there is a scene to use them on. -->
      <GmToolRail v-if="scene || guide" />
      <GmToolPanel v-if="scene" />
      <GmSidePanel />
      <GmConnectionBanner />
      <component :is="guide" v-if="guide" :insets="mapInsets" @close="endGuide" />

      <div v-if="placingImageId" class="banner" role="status">
        <UiIcon icon="token" :size="16" class="placing-icon" />
        <span>{{ t('tokens.placing', { name: placingName }) }}</span>
        <span class="hint">{{ t('tokens.placingKeys') }}</span>
        <button type="button" class="banner-close" :aria-label="t('common.cancel')" @click="stopPlacing">
          <UiIcon icon="close" :size="14" />
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.gm-view {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: var(--color-map);
}

.center {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: var(--space-6);
}

.center-card {
  display: grid;
  justify-items: center;
  gap: 6px;
  width: min(380px, calc(100vw - 32px));
  padding: var(--space-6);
  text-align: center;
}

.center-card h2 {
  margin-top: var(--space-1);
  font-size: 18px;
}

.dim {
  color: var(--color-text-muted);
}

.upload {
  margin: 52px 316px 8px 56px;
}

.first-scene {
  display: grid;
  justify-items: center;
  gap: var(--space-4);
  width: min(400px, 100%);
}

.first-scene h2 {
  font-size: var(--text-lg);
}

.link {
  font-weight: 600;
}

/* A hint bar under the scene tabs while an action waits for a click on the map. */
.banner {
  position: absolute;
  z-index: 12;
  top: 52px;
  left: 50%;
  translate: -50% 0;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  max-width: calc(100vw - 440px);
  padding: 6px 6px 6px 12px;
  border: 1px solid #000;
  border-radius: var(--radius-sm);
  background: var(--glass);
  box-shadow: var(--shadow-float), inset 0 0 0 1px var(--glass-edge);
  font-size: 13px;
  white-space: nowrap;
}

.placing-icon {
  color: var(--saffron-400);
}

.banner-close {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 3px;
  background: none;
  color: var(--color-text-secondary);
}

.banner-close:hover {
  background: var(--raise-hover);
  color: var(--color-text);
}
</style>
