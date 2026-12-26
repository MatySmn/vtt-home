<script setup lang="ts">
import { boxCellSize, turnedGridType, withCellSize, withGridType } from '~/lib/grid'
import type { GridType } from '~/lib/types'
import { attempt } from '../optimistic'
import { detectSceneGrid, searching } from './detection'
import { align, alignmentBox, followGrid, saveAlignment, setGridType, setGridVisible } from './grid-state'

const { t } = useI18n()
const editor = useEditorStore()
const toasts = useToastsStore()

const scene = computed(() => editor.map?.scene ?? null)

watch(() => scene.value?.grid, () => scene.value && followGrid(scene.value), { deep: true })

const hasGrid = computed(() => alignmentBox.value?.type !== 'none')

const gridVisible = computed({
  get: () => hasGrid.value && (scene.value?.grid.visible ?? false),
  set: (visible) => {
    if (!scene.value) {
      return
    }
    // Without a grid there is nothing to show yet.
    if (!hasGrid.value && alignmentBox.value) {
      align(scene.value, withGridType(alignmentBox.value, 'square'))
    }
    setGridVisible(scene.value, visible)
  },
})

const typeOptions = computed(() => [
  { value: 'square' as const, label: t('grid.square'), icon: 'square' as const },
  { value: 'hex-pointy' as const, label: t('grid.hexPointy'), icon: 'hexPointy' as const },
  { value: 'hex-flat' as const, label: t('grid.hexFlat'), icon: 'hexFlat' as const },
  { value: 'none' as const, label: t('grid.none'), icon: 'none' as const },
])
// Type and size are those on the screen, also on a turned map.
const gridType = computed({
  get: () => turnedGridType(alignmentBox.value?.type ?? 'square', scene.value?.rotation ?? 0),
  set: (type: GridType) => {
    if (scene.value) {
      setGridType(scene.value, turnedGridType(type, scene.value.rotation))
    }
  },
})

/** The size of one cell, edited through the size of the box. */
function cellSize(screenAxis: 'width' | 'height') {
  const mapAxis = computed(() => {
    const turned = (scene.value?.rotation ?? 0) % 180 !== 0
    return turned === (screenAxis === 'width') ? 'height' : 'width'
  })
  return computed({
    get: () => Math.round((alignmentBox.value ? boxCellSize(alignmentBox.value)[mapAxis.value] : 0) * 10) / 10,
    set: (size: number | string) => {
      const value = Number(size)
      if (scene.value && alignmentBox.value && value >= 1) {
        align(scene.value, withCellSize(alignmentBox.value, { [mapAxis.value]: value }))
      }
    },
  })
}
const cellWidth = cellSize('width')
const cellHeight = cellSize('height')

const tokenSize = computed({
  get: () => cellWidth.value,
  set: (size: number | string) => {
    cellWidth.value = size
    cellHeight.value = size
  },
})

const isSearching = computed(() => searching.value.has(scene.value?.id ?? ''))

async function detect() {
  // The search must not take keys pressed just before for a change made during it.
  saveAlignment()
  const current = scene.value
  // After a switch to another scene, the message would be about the wrong map.
  if (current && await attempt(() => detectSceneGrid(current)) === false && scene.value?.id === current.id) {
    toasts.show(t('grid.notDetected'))
  }
}
</script>

<template>
  <GmToolCard :title="t('grid.align')" wiki="grid" @keydown.esc="editor.toolId = 'select'">
    <UiSwitch v-model="gridVisible" :label="t('grid.show')" />
    <UiSegmented v-model="gridType" :options="typeOptions" :label="t('grid.type')" class="types" />
    <!-- Saved on change, not on input: a half-typed size would reach the players. -->
    <div :class="{ size: hasGrid }" @change="saveAlignment" @keydown.enter="editor.toolId = 'select'">
      <template v-if="hasGrid">
        <UiTextField v-model="cellWidth" type="number" :step="0.1" :min="1" :label="t('grid.cellWidth')" />
        <span class="times" aria-hidden="true">×</span>
        <UiTextField v-model="cellHeight" type="number" :step="0.1" :min="1" :label="t('grid.cellHeight')" />
      </template>
      <UiTextField v-else v-model="tokenSize" type="number" :min="1" :label="t('grid.tokenSize')" />
    </div>
    <UiButton icon="search" :disabled="isSearching" @click="detect">
      {{ isSearching ? t('grid.detecting') : t('grid.detect') }}
    </UiButton>
  </GmToolCard>
</template>

<style scoped>
.types {
  display: grid;
  grid-auto-columns: 1fr;
  grid-auto-flow: column;
}

.size {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: end;
  gap: var(--space-2);
}

.times {
  padding-bottom: 7px;
  color: var(--color-text-muted);
}
</style>
