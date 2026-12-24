<script setup lang="ts" generic="T extends string | number">
defineProps<{
  options: { value: T, label: string, title?: string }[]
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
      class="segment"
      :aria-pressed="model === option.value"
      :aria-label="option.title"
      @click="model = option.value"
    >
      {{ option.label }}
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
