<script setup lang="ts">
import { ALIGN_BOX_CELLS } from '~/lib/grid'
import { align, alignmentBox, followGrid, saveAlignment, setGridVisible } from './grid-state'

const { t } = useI18n()
const editor = useEditorStore()

const scene = computed(() => editor.map?.scene ?? null)

watch(() => scene.value?.grid, () => scene.value && followGrid(scene.value), { deep: true })

const gridVisible = computed({
  get: () => scene.value?.grid.visible ?? false,
  set: (visible) => {
    if (scene.value) {
      setGridVisible(scene.value, visible)
    }
  },
})

/** The size of one cell, edited through the size of the box over 3 × 3 cells. */
function cellSize(axis: 'width' | 'height') {
  return computed({
    get: () => Math.round(((alignmentBox.value?.[axis] ?? 0) / ALIGN_BOX_CELLS) * 10) / 10,
    set: (size: number | string) => {
      const value = Number(size)
      if (scene.value && alignmentBox.value && value >= 1) {
        align(scene.value, { ...alignmentBox.value, [axis]: value * ALIGN_BOX_CELLS })
      }
    },
  })
}
const cellWidth = cellSize('width')
const cellHeight = cellSize('height')
</script>

<template>
  <GmToolCard :title="t('grid.align')" @keydown.esc="editor.toolId = 'select'">
    <UiSwitch v-model="gridVisible" :label="t('grid.show')" />
    <!-- Saved on change, not on input: a half-typed size would reach the players. -->
    <div class="size" @change="saveAlignment" @keydown.enter="editor.toolId = 'select'">
      <UiTextField v-model="cellWidth" type="number" :step="0.1" :min="1" :label="t('grid.cellWidth')" />
      <span class="times" aria-hidden="true">×</span>
      <UiTextField v-model="cellHeight" type="number" :step="0.1" :min="1" :label="t('grid.cellHeight')" />
    </div>
  </GmToolCard>
</template>

<style scoped>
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
