<script setup lang="ts" generic="T extends string | number">
import type { IconName } from '~/lib/icons'

defineProps<{
  /** An icon replaces the label, which then becomes the accessible name and the tooltip. */
  options: { value: T, label: string, title?: string, icon?: IconName }[]
  /** Accessible name of the group. */
  label: string
}>()
const model = defineModel<T>({ required: true })
</script>

<template>
  <div class="segmented" role="group" :aria-label="label">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="segment press"
      :aria-pressed="model === option.value"
      :aria-label="option.title ?? (option.icon && option.label)"
      :title="option.icon && option.label"
      @click="model = option.value"
    >
      <UiIcon v-if="option.icon" :icon="option.icon" :size="17" />
      <template v-else>
        {{ option.label }}
      </template>
    </button>
  </div>
</template>

<style scoped>
.segmented {
  display: inline-flex;
  padding: 2px;
  border: 1px solid #000;
  border-radius: var(--radius-md);
  background: var(--inset);
  box-shadow: inset 0 0 0 1px var(--color-border);
}

.segment {
  display: grid;
  place-items: center;
  min-width: 34px;
  height: calc(var(--control-height) - 6px);
  padding: 0 var(--space-2);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.segment:hover {
  color: var(--color-text);
}

.segment[aria-pressed='true'] {
  border-color: var(--saffron-500);
  background: var(--tint-primary);
  color: var(--saffron-300);
}
</style>
