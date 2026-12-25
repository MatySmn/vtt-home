<script setup lang="ts" generic="T extends { id: string, folderId: string | null }">
import { isInside } from '~/lib/folders'
import type { FolderBranch } from '~/lib/folders'
import type { Folder, FolderKind } from '~/lib/types'
import { collapsedFolders, createFolder, deleteFolder, dragged, moveFolder, renameFolder, renamingId, setCollapsed } from './folders'
import { startItemDrag } from './item-drag'

const props = withDefaults(defineProps<{
  branch: FolderBranch<T>
  kind: FolderKind
  campaignId: string
  nested?: boolean
  /** Shows all folders open and keeps them so, for search results. */
  allOpen?: boolean
}>(), { nested: false })

defineSlots<{ item: (props: { item: T }) => unknown }>()

const { t } = useI18n()
const live = useLiveStore()
const dialogs = useDialogs()

const isOpen = (folder: Folder) => props.allOpen || !collapsedFolders.value.has(folder.id)

/**
 * The folder that was just clicked. Only this one unfolds softly; a search shows
 * its results at once. Not a ref, so resetting it does not render the list again.
 */
let toggledId: string | null = null

/** A long list fills the panel within one frame, so unfolding it would only cost time. */
const LONGEST_FOLD = 60
const unfolds = (node: { folder: Folder, count: number }) => toggledId === node.folder.id && node.count <= LONGEST_FOLD

function toggle(folder: Folder) {
  if (!props.allOpen) {
    toggledId = folder.id
    setCollapsed(folder.id, isOpen(folder))
  }
}

async function remove(folder: Folder) {
  const confirmed = await dialogs.confirm({
    title: t('folders.deleteTitle'),
    message: t('folders.deleteMessage', { name: folder.name }),
    confirmLabel: t('common.delete'),
    danger: true,
  })
  if (confirmed) {
    void deleteFolder(props.campaignId, folder)
  }
}

function newSubfolder(folder: Folder) {
  void createFolder(props.campaignId, props.kind, folder.id, t('folders.newName'))
}

/**
 * Whether a folder shows that it is empty. If the only thing in it is a dragged
 * row that came from elsewhere, the text keeps its room without being seen.
 * Otherwise the folder would grow by less than the list above it shrinks, and
 * its lower end would slip away from under the pointer.
 */
function emptyHint(node: FolderBranch<T>): 'shown' | 'room' | null {
  const ids = [...node.folders.map(child => child.folder.id), ...node.items.map(item => item.id)]
  if (!ids.length) {
    return 'shown'
  }
  return ids.length === 1 && dragged.value?.leftHome && ids[0] === dragged.value.id ? 'room' : null
}

/** Folders move into other folders, but never into themselves. */
function drag(event: PointerEvent, folder: Folder) {
  startItemDrag(event, {
    kind: props.kind,
    id: folder.id,
    folderId: folder.parentId,
    accepts: folderId => !isInside(live.state?.folders ?? {}, folderId, folder.id),
    drop: target => target.type === 'folder' && moveFolder(props.campaignId, folder.id, target.folderId),
  })
}
</script>

<template>
  <ul class="tree" :class="{ nested }">
    <li
      v-for="node in branch.folders"
      :key="node.folder.id"
      class="folder"
      :data-drop-kind="kind"
      :data-drop-folder="node.folder.id"
      :data-dragged="dragged?.id === node.folder.id || undefined"
    >
      <div class="folder-row" :data-row="node.folder.id" @pointerdown="drag($event, node.folder)">
        <button
          type="button"
          class="toggle"
          :aria-expanded="isOpen(node.folder)"
          :aria-label="node.folder.name"
          :disabled="allOpen"
          @click="toggle(node.folder)"
        >
          <UiIcon icon="chevron" :size="13" class="dim arrow" :class="{ open: isOpen(node.folder), turning: unfolds(node) }" />
          <UiIcon icon="folder" :size="16" class="dim" />
        </button>
        <UiInlineRename
          v-if="renamingId === node.folder.id"
          :value="node.folder.name"
          :label="t('common.name')"
          class="rename"
          @save="name => { renamingId = null; renameFolder(campaignId, node.folder, name) }"
          @cancel="renamingId = null"
        />
        <span
          v-else
          class="name"
          @click="toggle(node.folder)"
          @dblclick.stop="renamingId = node.folder.id"
        >{{ node.folder.name }}</span>
        <span class="actions">
          <button type="button" class="action press" :aria-label="t('folders.newSubfolder')" :title="t('folders.newSubfolder')" @click="newSubfolder(node.folder)">
            <UiIcon icon="folderPlus" :size="14" />
          </button>
          <button type="button" class="action press" :aria-label="t('common.rename')" :title="t('common.rename')" @click="renamingId = node.folder.id">
            <UiIcon icon="edit" :size="14" />
          </button>
          <button type="button" class="action danger press" :aria-label="t('common.delete')" :title="t('common.delete')" @click="remove(node.folder)">
            <UiIcon icon="trash" :size="14" />
          </button>
        </span>
      </div>
      <Transition name="fold" :css="unfolds(node)" @after-enter="toggledId = null" @after-leave="toggledId = null">
        <div v-if="isOpen(node.folder)" class="fold">
          <div class="fold-content">
            <FolderTree :branch="node" :kind="kind" :campaign-id="campaignId" :all-open="allOpen" nested>
              <template #item="{ item }">
                <slot name="item" :item="item" />
              </template>
            </FolderTree>
            <p v-if="emptyHint(node)" class="hint none" :class="emptyHint(node)">
              {{ t('folders.empty') }}
            </p>
          </div>
        </div>
      </Transition>
    </li>
    <li v-for="item in branch.items" :key="item.id" class="item" :data-row="item.id" :data-dragged="dragged?.id === item.id || undefined">
      <slot name="item" :item="item" />
    </li>
  </ul>
</template>

<style scoped>
/* The column is never wider than the list, so long names end in dots. */
.tree {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 3px;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Rows slide with top when the list makes room, see slide-rows.ts. */
.tree > li {
  position: relative;
}

/* Subfolders hang off a thin guide line. */
.nested {
  margin-left: 8px;
  padding: 3px 0 4px 10px;
  border-left: 1px solid var(--glass-edge);
}

/* A grid row is the way to animate a height that CSS does not know. */
.fold {
  position: relative;
  display: grid;
  grid-template-rows: 1fr;
  grid-template-columns: minmax(0, 1fr);
}

.fold-content {
  min-height: 0;
}

.fold-enter-active {
  animation: unfold var(--motion) var(--ease-out);
}

.fold-leave-active {
  animation: unfold var(--motion-out) reverse forwards;
}

/* Catches clicks. With pointer-events, every row would have to be styled again. */
.fold-leave-active::after {
  position: absolute;
  inset: 0;
  content: '';
}

.fold-enter-active > .fold-content,
.fold-leave-active > .fold-content {
  overflow: hidden;
}

@keyframes unfold {
  from {
    grid-template-rows: 0fr;
    opacity: 0;
  }
}

.folder-row {
  display: flex;
  align-items: center;
  gap: 2px;
  min-height: 32px;
  padding: 0 4px 0 2px;
  border: 1px solid #000;
  border-radius: 3px;
  background: linear-gradient(90deg, var(--raise-hover), rgb(0 0 0 / 0.3));
  font-weight: 600;
  user-select: none;
  touch-action: pan-y;
  cursor: pointer;
}

.toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 4px;
  border: none;
  background: none;
}

.dim {
  color: var(--color-text-muted);
}

.arrow.open {
  rotate: 90deg;
}

.arrow.turning {
  transition: rotate var(--motion) var(--ease-out);
}

.name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rename {
  flex: 1;
}

.actions {
  display: flex;
  opacity: 0;
  transition: opacity 0.12s;
}

.folder-row:hover .actions,
.folder-row:focus-within .actions {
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
  border: 1px solid transparent;
  border-radius: 3px;
  background: none;
  color: var(--color-text-secondary);
}

.action:hover {
  border-color: var(--color-border-strong);
  background: var(--raise-hover);
  color: var(--color-text);
}

.action.danger:hover {
  color: var(--danger);
}

.none {
  margin: 2px 0 2px 18px;
}

.room {
  visibility: hidden;
}
</style>
