<script setup lang="ts">
import type { IconName } from '~/lib/icons'

// One action in the card of the selected tokens.
defineProps<{
  icon: IconName | string
  label: string
  /** The keys that do the same. */
  keys?: string
  danger?: boolean
}>()
</script>

<template>
  <button type="button" class="action" :class="{ danger }">
    <UiIcon :icon="icon" :size="16" />
    {{ label }}
    <span v-if="keys" class="keys" aria-hidden="true">{{ keys }}</span>
  </button>
</template>

<style scoped>
.action {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  height: var(--control-height);
  padding: 0 var(--space-2);
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  text-align: left;
}

.action:hover {
  background: var(--raise-hover);
}

.keys {
  margin-left: auto;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.danger {
  color: var(--color-danger);
}
</style>
