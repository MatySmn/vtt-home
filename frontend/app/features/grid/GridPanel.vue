<script setup lang="ts">
import { ALIGN_BOX_CELLS } from '~/lib/grid'
import { alignmentBox, applyAlignment, saveGrid } from './grid-state'

const { t } = useI18n()
const editor = useEditorStore()

const scene = computed(() => editor.map?.scene ?? null)

const gridVisible = computed({
  get: () => scene.value?.grid.visible ?? false,
  set: (visible) => {
    if (scene.value) {
      saveGrid(scene.value, { ...scene.value.grid, visible })
    }
  },
})

/** The size of one cell, edited through the size of the box over 3 × 3 cells. */
function cellSize(axis: 'width' | 'height') {
  return computed({
    get: () => Math.round(((alignmentBox.value?.[axis] ?? 0) / ALIGN_BOX_CELLS) * 10) / 10,
    set: (size: number | string) => {
      const value = Number(size)
      if (alignmentBox.value && value > 0) {
        alignmentBox.value = { ...alignmentBox.value, [axis]: value * ALIGN_BOX_CELLS }
      }
    },
  })
}
const cellWidth = cellSize('width')
const cellHeight = cellSize('height')

function apply() {
  if (editor.map) {
    applyAlignment(editor.map)
  }
}
</script>

<template>
  <GmToolCard :title="t('tools.grid')">
    <UiSwitch v-model="gridVisible" :label="t('grid.show')" />
    <p class="hint">
      {{ t('grid.instructions') }}
    </p>
    <div class="size">
      <UiTextField v-model="cellWidth" type="number" :step="0.1" :min="1" :label="t('grid.cellWidth')" />
      <span class="times" aria-hidden="true">×</span>
      <UiTextField v-model="cellHeight" type="number" :step="0.1" :min="1" :label="t('grid.cellHeight')" />
    </div>
    <div class="actions">
      <UiButton size="sm" variant="ghost" @click="editor.toolId = 'select'">
        {{ t('common.cancel') }}
      </UiButton>
      <UiButton size="sm" variant="primary" icon="check" @click="apply">
        {{ t('common.apply') }}
      </UiButton>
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
