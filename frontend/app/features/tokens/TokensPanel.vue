<script setup lang="ts">
import { fileUrl } from '~/lib/api'
import { folderTree } from '~/lib/folders'
import type { TokenImage } from '~/lib/types'
import FolderTree from '../folders/FolderTree.vue'
import { createFolder, fileInto, renamingId, setCollapsed } from '../folders/folders'
import { fileDrop, startItemDrag } from '../folders/item-drag'
import { landingPoint, placeImage, placingImageId, startPlacing, stopPlacing } from './placement'
import { deleteTokenImage, renameTokenImage, tokenPreview, uploadTokenImages } from './tokens'

const { t } = useI18n()
const live = useLiveStore()
const editor = useEditorStore()
const dialogs = useDialogs()

const ACCEPTED_TYPES = 'image/png,image/jpeg,image/webp'
const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

const fileInput = ref<HTMLInputElement>()
const uploading = ref(0)
const campaignId = computed(() => live.state!.campaign.id)
const images = computed(() => Object.values(live.state?.tokenImages ?? {}).sort((a, b) => byName.compare(a.name, b.name)))
const tree = computed(() => folderTree(Object.values(live.state?.folders ?? {}), 'token', images.value))
const isEmpty = computed(() => !tree.value.folders.length && !tree.value.items.length && !uploading.value)

async function upload(files: File[], folderId: string | null = null) {
  if (folderId) {
    setCollapsed(folderId, false)
  }
  uploading.value += files.length
  await uploadTokenImages(campaignId.value, files, folderId)
  uploading.value -= files.length
}

function chooseFiles(input: HTMLInputElement) {
  upload([...(input.files ?? [])])
  input.value = ''
}

const drop = fileDrop('token', upload)

/** Clicking an image arms it: the next click on the map places it. */
function togglePlacing(image: TokenImage) {
  if (placingImageId.value === image.id) {
    stopPlacing()
  }
  else {
    startPlacing(image.id)
  }
}

function drag(event: PointerEvent, image: TokenImage) {
  startItemDrag(event, {
    kind: 'token',
    label: image.name,
    imageUrl: fileUrl(campaignId.value, image.id),
    overMap: (world, altKey) => {
      const map = editor.map
      tokenPreview.value = map && world
        ? { imageId: image.id, size: 1, pointer: world, target: landingPoint(map, world, 1, altKey) }
        : null
    },
    drop: (target) => {
      if (target.type === 'folder') {
        fileInto(campaignId.value, 'token', image, target.folderId)
      }
      else if (editor.map) {
        editor.toolId = 'select'
        placeImage(editor.map, image.id, target.world, target.altKey)
      }
    },
  })
}

function saveName(image: TokenImage, name: string) {
  renamingId.value = null
  renameTokenImage(campaignId.value, image, name)
}

async function remove(image: TokenImage) {
  const count = Object.values(live.state?.tokens ?? {}).filter(token => token.imageId === image.id).length
  const confirmed = await dialogs.confirm({
    title: t('tokens.deleteImageTitle'),
    message: t('tokens.deleteImageMessage', { name: image.name, count }),
    confirmLabel: t('common.delete'),
    danger: true,
  })
  if (confirmed) {
    if (placingImageId.value === image.id) {
      stopPlacing()
    }
    deleteTokenImage(campaignId.value, image)
  }
}

function menuItems(image: TokenImage) {
  return [
    { label: t('common.rename'), icon: 'edit' as const, select: () => (renamingId.value = image.id) },
    { label: t('common.delete'), icon: 'trash' as const, danger: true, select: () => remove(image) },
  ]
}
</script>

<template>
  <div class="tokens-panel">
    <div class="panel-head">
      <input
        ref="fileInput"
        type="file"
        class="visually-hidden"
        :accept="ACCEPTED_TYPES"
        multiple
        tabindex="-1"
        @change="chooseFiles($event.target as HTMLInputElement)"
      >
      <UiButton size="sm" variant="primary" icon="upload" @click="fileInput?.click()">
        {{ t('tokens.addImages') }}
      </UiButton>
      <UiButton size="sm" icon="folderPlus" @click="createFolder(campaignId, 'token', null, t('folders.newName'))">
        {{ t('folders.short') }}
      </UiButton>
    </div>

    <div
      class="list"
      data-drop-kind="token"
      data-drop-folder=""
      @dragover="drop.dragover"
      @dragleave="drop.dragleave"
      @drop="drop.drop"
    >
      <UiEmptyState v-if="isEmpty" icon="token" :title="t('tokens.emptyTitle')" :text="t('tokens.emptyText')" />

      <FolderTree :branch="tree" kind="token" :campaign-id="campaignId">
        <template #item="{ item: image }">
          <div class="token" :class="{ placing: placingImageId === image.id }">
            <div v-if="renamingId === image.id" class="token-body">
              <img :src="fileUrl(campaignId, image.id)" alt="" class="portrait" draggable="false">
              <UiInlineRename :value="image.name" :label="t('common.name')" @save="name => saveName(image, name)" @cancel="renamingId = null" />
            </div>
            <button
              v-else
              type="button"
              class="token-body"
              :aria-pressed="placingImageId === image.id"
              :aria-label="t('tokens.place', { name: image.name })"
              draggable="false"
              @pointerdown="drag($event, image)"
              @click="togglePlacing(image)"
            >
              <img :src="fileUrl(campaignId, image.id)" alt="" class="portrait" loading="lazy" draggable="false">
              <span class="name">{{ image.name }}</span>
            </button>
            <div class="actions">
              <UiMenu :items="menuItems(image)" :label="t('common.moreActions')" />
            </div>
          </div>
        </template>
      </FolderTree>

      <div v-for="index in uploading" :key="`upload-${index}`" class="token uploading">
        <span class="portrait spinner" aria-hidden="true" />
        <span class="name">{{ t('scenes.uploading') }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tokens-panel {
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

.list :deep(.empty) {
  align-self: center;
  margin: var(--space-6) 0;
}

.token {
  position: relative;
  display: flex;
  align-items: center;
}

.token-body {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
  height: 40px;
  padding: 0 36px 0 4px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  background: none;
  color: var(--color-text);
  text-align: left;
  user-select: none;
  touch-action: pan-y;
  cursor: grab;
}

div.token-body {
  cursor: default;
}

.token-body:hover {
  background: var(--raise-hover);
}

/* Saffron: armed for placing with the next click on the map. */
.token-body[aria-pressed='true'] {
  border-color: var(--saffron-500);
  background: var(--tint-primary);
  box-shadow: var(--glow-primary);
}

.portrait {
  width: 32px;
  height: 32px;
  flex: none;
  border: 1px solid #000;
  border-radius: 50%;
  background: var(--inset);
  box-shadow: 0 0 0 1px var(--color-border-strong);
  object-fit: cover;
}

.name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.actions {
  position: absolute;
  right: 4px;
  opacity: 0;
  transition: opacity 0.12s;
}

.token:hover .actions,
.token:focus-within .actions {
  opacity: 1;
}

@media (hover: none) {
  .actions {
    opacity: 1;
  }
}

.uploading {
  gap: var(--space-2);
  height: 40px;
  padding-left: 4px;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.spinner {
  border: 2px solid var(--color-border-strong);
  border-top-color: var(--color-primary);
  box-shadow: none;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    rotate: 360deg;
  }
}
</style>
