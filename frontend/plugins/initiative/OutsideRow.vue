<script setup lang="ts">
import { fileUrl } from '~/lib/api'
import { numbersOf } from './combat'
import type { Fighter } from './combat'

// Someone on the map who does not fight. A click adds them.
defineProps<{ fighter: Fighter, campaignId: string, selected: boolean }>()
</script>

<template>
  <li>
    <button type="button" class="outside press" :class="{ selected }" :title="$t('plugins.initiative.add')">
      <img :src="fileUrl(campaignId, fighter.tokens[0]!.imageId)" alt="" draggable="false" class="portrait">
      <span class="name">{{ fighter.tokens[0]!.name }}</span>
      <span class="numbers">{{ numbersOf(fighter.tokens) }}</span>
      <UiIcon icon="plus" :size="16" class="plus" />
    </button>
  </li>
</template>

<style scoped>
.outside {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  height: 38px;
  padding: 0 10px 0 6px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  background: none;
  color: var(--color-text-secondary);
  text-align: left;
}

.outside:hover {
  background: var(--raise-hover);
  color: var(--color-text);
}

/* Selected on the map. */
.selected {
  border-color: var(--line-primary);
  background: var(--tint-primary);
}

.portrait {
  width: 28px;
  height: 28px;
  flex: none;
  border: 1px solid #000;
  border-radius: 50%;
  background: var(--inset);
  box-shadow: 0 0 0 1px var(--color-border-strong);
  object-fit: cover;
}

.name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.numbers {
  flex: 1;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  white-space: nowrap;
}

.plus {
  color: var(--color-text-muted);
}

.outside:hover .plus {
  color: var(--saffron-300);
}
</style>
