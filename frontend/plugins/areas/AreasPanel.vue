<script setup lang="ts">
import { isTyping } from '~/lib/typing'
import { COLORS, SHAPES } from './areas'
import type { AreaStyle, Shape } from './areas'
import { areasOn, draft, removeArea, saveArea, saveAreas, selectedId, setNextStyle, styleOfNext } from './areas-state'
import * as icons from './icons'
import SizeField from './SizeField.vue'

// Sets the selected area, or how the next one looks.
const { t } = useI18n()
const text = (key: string) => t(`plugins.areas.${key}`)
const dialogs = useDialogs()
const editor = useEditorStore()

const areas = computed(() => (editor.map?.scene ? areasOn(editor.map) : []))
const selected = computed(() => areas.value.find(area => area.id === selectedId.value))
/** While an area is drawn, the fields follow it. */
const drawn = computed(() => (draft.value?.waiting === false ? draft.value.area : undefined))
const style = computed<AreaStyle>(() => drawn.value ?? selected.value ?? styleOfNext())
const unit = computed(() => String(editor.map?.setting('areas', 'unit') ?? 'feet'))

function change(changes: Partial<AreaStyle>) {
  if (selected.value && editor.map) {
    saveArea(editor.map, { ...selected.value, ...changes })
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

const shapes = computed(() => SHAPES.map(value => ({ value, label: text(`shapes.${value}`), icon: icons[value] })))
/** Another shape is for the next area. The selected one stays as it is. */
const shape = computed({
  get: () => style.value.shape,
  set: (value: Shape) => {
    selectedId.value = null
    setNextStyle({ shape: value })
  },
})

async function removeAll() {
  const confirmed = await dialogs.confirm({
    title: text('deleteAllTitle'),
    message: text('deleteAllMessage'),
    confirmLabel: t('common.delete'),
    danger: true,
  })
  if (confirmed && editor.map) {
    saveAreas(editor.map, [])
  }
}

function onDelete(event: KeyboardEvent) {
  if (selected.value && editor.map && !isTyping(event.target)) {
    removeArea(editor.map, selected.value.id)
  }
}

function onEscape() {
  if (selected.value) {
    selectedId.value = null
  }
  else {
    editor.toolId = 'select'
  }
}
</script>

<template>
  <GmToolCard :title="text('name')" wiki="areas" @keydown.esc="onEscape" @keydown.delete="onDelete">
    <div class="shapes" role="group" :aria-label="text('shape')">
      <button
        v-for="option in shapes"
        :key="option.value"
        type="button"
        class="shape press"
        :aria-pressed="shape === option.value"
        :aria-label="option.label"
        :title="option.label"
        @click="shape = option.value"
      >
        <UiIcon :icon="option.icon" :size="19" />
      </button>
    </div>
    <SizeField v-model="size" :label="text(`sizes.${style.shape}`)" :unit="unit" />
    <SizeField v-if="style.shape === 'line'" v-model="width" :label="text('width')" :unit="unit" />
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
    <UiButton v-if="selected" icon="trash" block @click="removeArea(editor.map!, selected.id)">
      {{ text('delete') }}
    </UiButton>
    <UiButton v-else icon="trash" variant="ghost" block :disabled="!areas.length" @click="removeAll">
      {{ text('deleteAll') }}
    </UiButton>
  </GmToolCard>
</template>

<style scoped>
.shapes {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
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
