<script setup lang="ts">
import type { IconName } from '~/lib/icons'

defineProps<{
  icon?: IconName
  title: string
  text?: string
}>()
</script>

<template>
  <div class="empty">
    <UiIcon v-if="icon" :icon="icon" :size="36" class="icon" />
    <slot name="illustration" />
    <h2 class="title">
      {{ title }}
    </h2>
    <p v-if="text" class="text">
      {{ text }}
    </p>
    <div v-if="$slots.default" class="actions">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  max-width: 360px;
  text-align: center;
}

.icon {
  color: var(--color-text-muted);
}

.title {
  font-size: var(--text-lg);
}

.text {
  color: var(--color-text-secondary);
}

.actions {
  display: flex;
  gap: var(--space-2);
  margin-top: var(--space-2);
}
</style>
