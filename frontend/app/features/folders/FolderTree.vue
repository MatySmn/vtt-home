<script setup lang="ts" generic="T extends { id: string, folderId: string | null }">
import { isInside } from '~/lib/folders'
import type { FolderBranch } from '~/lib/folders'
import { icons } from '~/lib/icons'
import type { Folder, FolderKind } from '~/lib/types'
import { collapsedFolders, createFolder, deleteFolder, moveFolder, renameFolder, renamingId, setCollapsed } from './folders'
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

function toggle(folder: Folder) {
  if (!props.allOpen) {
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
    deleteFolder(props.campaignId, folder)
  }
}

function newSubfolder(folder: Folder) {
  createFolder(props.campaignId, props.kind, folder.id, t('folders.newName'))
}

/** Folders move into other folders, but never into themselves. */
function drag(event: PointerEvent, folder: Folder) {
  startItemDrag(event, {
    kind: props.kind,
    label: folder.name,
    icon: icons.folder,
    accepts: folderId => !isInside(live.state?.folders ?? {}, folderId, folder.id),
    drop: target => target.type === 'folder' && moveFolder(props.campaignId, folder, target.folderId),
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
    >
      <div class="folder-row" @pointerdown="drag($event, node.folder)">
        <button
          type="button"
          class="toggle"
          :aria-expanded="isOpen(node.folder)"
          :aria-label="node.folder.name"
          :disabled="allOpen"
          @click="toggle(node.folder)"
        >
          <UiIcon :icon="isOpen(node.folder) ? 'chevronDown' : 'chevron'" :size="13" class="dim" />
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
          <button type="button" class="action" :aria-label="t('folders.newSubfolder')" :title="t('folders.newSubfolder')" @click="newSubfolder(node.folder)">
            <UiIcon icon="folderPlus" :size="14" />
          </button>
          <button type="button" class="action" :aria-label="t('common.rename')" :title="t('common.rename')" @click="renamingId = node.folder.id">
            <UiIcon icon="edit" :size="14" />
          </button>
          <button type="button" class="action danger" :aria-label="t('common.delete')" :title="t('common.delete')" @click="remove(node.folder)">
            <UiIcon icon="trash" :size="14" />
          </button>
        </span>
      </div>
      <FolderTree v-if="isOpen(node.folder)" :branch="node" :kind="kind" :campaign-id="campaignId" :all-open="allOpen" nested>
        <template #item="{ item }">
          <slot name="item" :item="item" />
        </template>
      </FolderTree>
      <p v-if="isOpen(node.folder) && !node.count && !node.folders.length" class="hint none">
        {{ t('folders.empty') }}
      </p>
    </li>
    <li v-for="item in branch.items" :key="item.id" class="item">
      <slot name="item" :item="item" />
    </li>
  </ul>
</template>

<style scoped>
.tree {
  display: grid;
  gap: 3px;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Subfolders hang off a thin guide line. */
.nested {
  margin-left: 8px;
  padding: 3px 0 4px 10px;
  border-left: 1px solid var(--glass-edge);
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
</style>
