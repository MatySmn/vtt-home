<script setup lang="ts">
// A length in cells, shown and entered in the unit of the campaign. The buttons go cell by cell.
defineProps<{ label: string }>()
const cells = defineModel<number>({ required: true })

const { t } = useI18n()
const { unit, format, parse } = useCellSize()
const MAX_CELLS = 100

const shown = computed(() => format(cells.value))

function set(value: number) {
  if (value > 0) {
    cells.value = Math.min(MAX_CELLS, value)
  }
}

function step(direction: 1 | -1) {
  set(Math.max(1, direction > 0 ? Math.floor(cells.value) + 1 : Math.ceil(cells.value) - 1))
}

function onChange(event: Event) {
  const input = event.target as HTMLInputElement
  set(parse(input.value))
  input.value = shown.value
}
</script>

<template>
  <div class="row">
    <span class="label">{{ label }}</span>
    <div class="stepper" role="group" :aria-label="label">
      <button type="button" :aria-label="t('units.smaller')" :disabled="cells <= 1" @click="step(-1)">
        <UiIcon icon="minus" :size="13" />
      </button>
      <label class="value">
        <input
          :value="shown"
          inputmode="decimal"
          autocomplete="off"
          maxlength="9"
          :size="shown.length"
          :aria-label="label"
          @focus="($event.target as HTMLInputElement).select()"
          @change="onChange"
          @keydown.enter="($event.target as HTMLInputElement).blur()"
        >
        <span>{{ unit }}</span>
      </label>
      <button type="button" :aria-label="t('units.larger')" @click="step(1)">
        <UiIcon icon="plus" :size="13" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.label {
  color: var(--color-text-secondary);
}

.stepper {
  display: flex;
  align-items: center;
  height: var(--control-height);
  border: 1px solid #000;
  border-radius: var(--radius-md);
  background: var(--inset);
  box-shadow: inset 0 0 0 1px var(--color-border);
}

button {
  display: grid;
  place-items: center;
  width: 30px;
  height: 100%;
  padding: 0;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--color-text-secondary);
}

button:hover:not(:disabled) {
  color: var(--color-text);
}

button:disabled {
  opacity: 0.35;
}

.value {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 4px;
  width: 78px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.value span {
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
  font-weight: 400;
}

input {
  box-sizing: content-box;
  min-width: 1ch;
  padding: 0;
  border: none;
  background: none;
  color: var(--color-text);
  font: inherit;
  text-align: right;
  field-sizing: content;
}

input:focus {
  outline: none;
  color: var(--saffron-300);
}
</style>
