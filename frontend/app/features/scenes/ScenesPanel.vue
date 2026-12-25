<script setup lang="ts">
import { thumbUrl } from '~/lib/api'
import { folderTree } from '~/lib/folders'
import type { Scene } from '~/lib/types'
import FolderTree from '../folders/FolderTree.vue'
import { createFolder, dragged, fileInto, markArrived, renamingId, setCollapsed, useTreeSearch } from '../folders/folders'
import { fileDrop, startItemDrag } from '../folders/item-drag'
import { createScene, createScenes, deleteScene, openNewScene, renameScene, rotateScene, setLiveScene } from './scenes'

const { t } = useI18n()
const route = useRoute()
const live = useLiveStore()
const dialogs = useDialogs()

const adding = ref(false)
const uploading = ref(0)

const campaign = computed(() => live.state!.campaign)
const tree = computed(() => folderTree(Object.values(live.state?.folders ?? {}), 'scene', Object.values(live.state?.scenes ?? {}), dragged.value))
const isEmpty = computed(() => !tree.value.folders.length && !tree.value.items.length && !uploading.value)
const { query, searching, shown, nothingFound } = useTreeSearch(tree)

async function upload(files: File[], folderId: string | null = null) {
  query.value = '' // New items must not hide behind a search.
  if (folderId) {
    setCollapsed(folderId, false)
  }
  for (const file of files) {
    uploading.value++
    await createScenes(campaign.value.id, [file], folderId)
    uploading.value--
  }
}

async function addUrl(url: string, signal: AbortSignal) {
  const scene = await createScene(campaign.value.id, url, null, signal)
  // The grid tool can only give the map the focus once the dialog is closed.
  adding.value = false
  query.value = ''
  await nextTick()
  await openNewScene(scene)
}

function newFolder() {
  query.value = ''
  void createFolder(campaign.value.id, 'scene', null, t('folders.newName'))
}

const drop = fileDrop('scene', upload)

async function remove(scene: Scene) {
  const confirmed = await dialogs.confirm({
    title: t('scenes.deleteTitle'),
    message: t('scenes.deleteMessage', { name: scene.name }),
    confirmLabel: t('common.delete'),
    danger: true,
  })
  if (confirmed) {
    void deleteScene(scene)
  }
}

function toggleLive(scene: Scene) {
  void setLiveScene(campaign.value, campaign.value.liveSceneId === scene.id ? null : scene.id)
}

function drag(event: PointerEvent, scene: Scene) {
  startItemDrag(event, {
    kind: 'scene',
    id: scene.id,
    folderId: scene.folderId,
    drop: target => target.type === 'folder' && fileInto(scene.campaignId, 'scene', scene.id, target.folderId),
  })
}

function saveName(scene: Scene, name: string) {
  renamingId.value = null
  renameScene(scene, name)
  void markArrived(scene.id, true)
}
</script>

<template>
  <div class="scenes-panel">
    <div class="panel-head">
      <UiButton size="sm" variant="primary" icon="plus" @click="adding = true">
        {{ t('scenes.new') }}
      </UiButton>
      <UiButton size="sm" icon="folderPlus" @click="newFolder">
        {{ t('folders.short') }}
      </UiButton>
    </div>

    <Teleport defer to="#side-panel-tools">
      <UiSearchField v-if="!isEmpty" v-model="query" :label="t('scenes.search')" />
    </Teleport>

    <ImageDialog v-model:open="adding" :title="t('scenes.new')" multiple :add-url="addUrl" @files="files => upload(files)" />

    <div
      class="list"
      data-drop-kind="scene"
      data-drop-folder=""
      @dragover="drop.dragover"
      @dragleave="drop.dragleave"
      @drop="drop.drop"
    >
      <div v-if="isEmpty" class="empty">
        <p>{{ t('scenes.emptyListTitle') }}</p>
        <p class="hint">
          {{ t('scenes.emptyListText') }}
        </p>
      </div>

      <p v-if="nothingFound" class="hint nothing" role="status">
        {{ t('search.nothing', { query: query.trim() }) }}
      </p>

      <FolderTree :branch="shown" :all-open="searching" kind="scene" :campaign-id="campaign.id">
        <template #item="{ item: scene }">
          <div
            class="scene"
            :class="{ current: route.params.sceneId === scene.id, live: campaign.liveSceneId === scene.id }"
            @pointerdown="drag($event, scene)"
          >
            <img :src="thumbUrl(scene.campaignId, scene.id)" alt="" class="thumb" loading="lazy" draggable="false">
            <span class="shade" />
            <UiInlineRename
              v-if="renamingId === scene.id"
              :value="scene.name"
              :label="t('common.name')"
              class="rename"
              @save="name => saveName(scene, name)"
              @cancel="renamingId = null"
            />
            <NuxtLink
              v-else
              :to="`/campaigns/${scene.campaignId}/${scene.id}`"
              class="scene-link"
              draggable="false"
              :aria-current="route.params.sceneId === scene.id ? 'page' : undefined"
              @dblclick.prevent="renamingId = scene.id"
            >
              <UiIcon v-if="campaign.liveSceneId === scene.id" icon="bullseye" :size="14" class="live-icon" />
              <span class="scene-name">{{ scene.name }}</span>
            </NuxtLink>
            <span class="actions">
              <button
                type="button"
                class="action press"
                :class="{ on: campaign.liveSceneId === scene.id }"
                :aria-label="campaign.liveSceneId === scene.id ? t('scenes.stopShowing') : t('scenes.showToPlayers')"
                :title="campaign.liveSceneId === scene.id ? t('scenes.stopShowing') : t('scenes.showToPlayers')"
                @click="toggleLive(scene)"
              >
                <UiIcon icon="bullseye" :size="14" />
              </button>
              <button type="button" class="action press" :aria-label="t('common.rename')" :title="t('common.rename')" @click="renamingId = scene.id">
                <UiIcon icon="edit" :size="14" />
              </button>
              <button type="button" class="action press" :aria-label="t('map.rotate')" :title="t('map.rotate')" @click="rotateScene(scene)">
                <UiIcon icon="rotate" :size="14" />
              </button>
              <button type="button" class="action danger press" :aria-label="t('common.delete')" :title="t('common.delete')" @click="remove(scene)">
                <UiIcon icon="trash" :size="14" />
              </button>
            </span>
          </div>
        </template>
      </FolderTree>

      <div v-for="index in uploading" :key="`upload-${index}`" class="scene uploading">
        <span class="spinner" aria-hidden="true" />
        <span>{{ t('scenes.uploading') }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scenes-panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.panel-head {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  padding: 0 10px 10px;
  border-bottom: 1px solid var(--glass-edge);
}

.nothing {
  padding: var(--space-4) var(--space-2);
  overflow-wrap: anywhere;
  text-align: center;
}

.list {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 3px;
  min-height: 80px;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 8px 6px;
}

.empty {
  padding: var(--space-4) var(--space-2);
  text-align: center;
}

/* A scene is a banner of its map, named in the lower left corner. */
.scene {
  position: relative;
  display: flex;
  align-items: flex-end;
  height: 54px;
  flex: none;
  overflow: hidden;
  border: 1px solid #000;
  border-radius: 3px;
  background: linear-gradient(135deg, var(--espresso-800), var(--espresso-950));
  user-select: none;
  touch-action: pan-y;
}

.thumb {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.75;
  transition: opacity 0.15s;
}

.scene:hover .thumb {
  opacity: 0.95;
}

.shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(0deg, rgb(0 0 0 / 0.85), rgb(0 0 0 / 0.1) 70%);
  pointer-events: none;
}

/* Saffron: the scene the game master is working on. */
.current {
  border-color: var(--saffron-500);
  box-shadow: var(--glow-primary);
}

.scene-link {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: flex-end;
  gap: 6px;
  min-width: 0;
  padding: 0 8px 6px;
  color: var(--color-text);
  font-weight: 600;
  text-decoration: none;
  text-shadow: 0 0 4px #000, 0 1px 2px #000;
}

/* Inside the edge, where it is not cut off. */
.scene-link:focus-visible {
  outline-offset: -2px;
}

.scene-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Honey: the scene the players see. */
.live-icon {
  margin-bottom: 2px;
  color: var(--color-accent);
  filter: drop-shadow(0 0 3px rgb(249 210 112 / 0.85));
}

.rename {
  position: relative;
  margin: 0 8px 5px;
}

.actions {
  position: absolute;
  top: 4px;
  right: 4px;
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.12s;
}

.scene:hover .actions,
.scene:focus-within .actions {
  opacity: 1;
}

@media (pointer: coarse) {
  .actions {
    opacity: 1;
  }
}

.action {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border: 1px solid #000;
  border-radius: 3px;
  background: rgb(0 0 0 / 0.7);
  color: var(--color-text);
}

.action:hover {
  border-color: var(--saffron-500);
  color: #fff;
}

.action.on {
  color: var(--color-accent);
}

.action.danger:hover {
  border-color: var(--danger);
  color: var(--danger);
}

.uploading {
  align-items: center;
  gap: var(--space-2);
  padding: 0 var(--space-3);
  border-style: dashed;
  border-color: var(--color-border-strong);
  background: none;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.spinner {
  width: 16px;
  height: 16px;
  border: 2px solid var(--color-border-strong);
  border-top-color: var(--color-primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    rotate: 360deg;
  }
}
</style>
