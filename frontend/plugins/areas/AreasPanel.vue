<script setup lang="ts">
import { isTyping } from '~/lib/typing'
import { COLORS, SHAPES, withSize } from './areas'
import type { AreaStyle } from './areas'
import { areasOn, draft, nextStyle, placing, removeArea, reset, saveArea, saveAreas, selectedId, setNextStyle, startPlacing, stepBack, styleOfNext } from './areas-state'
import * as icons from './icons'

// Edits the selected area, or chooses the next one and how it looks.
const { t } = useI18n()
const text = (key: string) => t(`plugins.areas.${key}`)
const dialogs = useDialogs()
const editor = useEditorStore()

const areas = computed(() => (editor.map?.scene ? areasOn(editor.map) : []))
const selected = computed(() => areas.value.find(area => area.id === selectedId.value))
/** While an area is drawn, the fields follow it. */
const drawn = computed(() => (draft.value?.waiting === false ? draft.value.area : undefined))
const style = computed<AreaStyle>(() => drawn.value ?? selected.value ?? styleOfNext())

function change(changes: Partial<AreaStyle>) {
  if (selected.value && editor.map?.scene) {
    const { size = selected.value.size } = changes
    saveArea(editor.map, { ...withSize(selected.value, size, editor.map.scene.grid), ...changes })
  }
  else {
    setNextStyle(changes)
  }
}

const field = <Key extends keyof AreaStyle>(key: Key) => computed({
  get: () => style.value[key],
  set: value => change({ [key]: value }),
})
const size = field('size')
const width = field('width')
const visible = computed({ get: () => !style.value.hidden, set: isVisible => change({ hidden: !isVisible }) })

/** Without a shape, the tool edits what is on the map. */
const modes = computed(() => [
  { label: text('edit'), icon: 'select' as const, active: !placing.value, choose: reset },
  ...SHAPES.map(shape => ({
    label: text(`shapes.${shape}`),
    icon: icons[shape],
    active: placing.value && nextStyle.shape === shape,
    choose: () => startPlacing(shape),
  })),
])

async function removeAll() {
  const sceneId = editor.map?.scene?.id
  const confirmed = await dialogs.confirm({
    title: text('deleteAllTitle'),
    message: text('deleteAllMessage'),
    confirmLabel: t('common.delete'),
    danger: true,
  })
  // The Back button of the browser can change the scene while the question is open.
  if (confirmed && editor.map && editor.map.scene?.id === sceneId) {
    saveAreas(editor.map, [])
  }
}

function onDelete(event: KeyboardEvent) {
  if (selected.value && editor.map && !isTyping(event.target)) {
    removeArea(editor.map, selected.value.id)
  }
}
</script>

<template>
  <GmToolCard :title="text('name')" wiki="areas" @keydown.esc="stepBack" @keydown.delete="onDelete">
    <div class="shapes" role="group" :aria-label="text('shape')">
      <button
        v-for="mode in modes"
        :key="mode.label"
        type="button"
        class="shape press"
        :aria-pressed="mode.active"
        :aria-label="mode.label"
        :title="mode.label"
        @click="mode.active ? reset() : mode.choose()"
      >
        <UiIcon :icon="mode.icon" :size="19" />
      </button>
    </div>
    <template v-if="placing || selected">
      <LengthField v-model="size" :label="text(`sizes.${style.shape}`)" />
      <LengthField v-if="style.shape === 'line'" v-model="width" :label="text('width')" />
      <div class="colors" role="radiogroup" :aria-label="text('color')">
        <button
          v-for="option in COLORS"
          :key="option.id"
          type="button"
          role="radio"
          class="color press"
          :aria-checked="style.color === option.color"
          :aria-label="text(`colors.${option.id}`)"
          :title="text(`colors.${option.id}`)"
          :style="{ '--color': option.color }"
          @click="change({ color: option.color })"
        />
      </div>
      <UiSwitch v-model="visible" :label="text('visible')" />
    </template>
    <UiButton v-if="selected" icon="trash" block @click="removeArea(editor.map!, selected.id)">
      {{ text('delete') }}
    </UiButton>
    <UiButton v-else-if="!placing && areas.length" icon="trash" variant="ghost" block @click="removeAll">
      {{ text('deleteAll') }}
    </UiButton>
  </GmToolCard>
</template>

<style scoped>
.shapes {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  padding: 2px;
  border: 1px solid #000;
  border-radius: var(--radius-md);
  background: var(--inset);
  box-shadow: inset 0 0 0 1px var(--color-border);
}

.shape {
  display: grid;
  place-items: center;
  height: calc(var(--control-height) + 2px);
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--color-text-secondary);
}

.shape:hover {
  color: var(--color-text);
}

.shape[aria-pressed='true'] {
  border-color: var(--saffron-500);
  background: var(--tint-primary);
  color: var(--saffron-300);
}

.colors {
  display: flex;
  justify-content: space-between;
}

.color {
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid #000;
  border-radius: 50%;
  background: var(--color);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.18);
}

.color[aria-checked='true'] {
  outline: 2px solid var(--saffron-400);
  outline-offset: 2px;
}
</style>
