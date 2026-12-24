<script setup lang="ts">
import type { Campaign, Scene } from '~/lib/types'

defineProps<{
  campaign: Campaign
  scene: Scene | null
}>()
defineEmits<{ guide: [] }>()

const { t } = useI18n()
</script>

<template>
  <header class="top-bar">
    <GmSceneNav :campaign="campaign" :scene="scene" class="nav" />
    <div class="group">
      <UiIconButton icon="help" :label="t('guide.title')" tooltip="left" @click="$emit('guide')" />
      <GmDisplayButton :campaign="campaign" />
      <UiIconButton :to="`/campaigns/${campaign.id}/settings`" icon="settings" :label="t('settings.title')" tooltip="left" />
    </div>
  </header>
</template>

<style scoped>
.top-bar {
  position: absolute;
  /* Above the side panel, so the campaign menu and the display popover can overlap it. */
  z-index: 20;
  top: var(--space-2);
  left: var(--space-2);
  right: var(--space-2);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
  pointer-events: none;
}

.nav {
  min-width: 0;
}

.group {
  display: flex;
  align-items: center;
  height: 34px;
  padding: 0 1px;
  border: 1px solid #000;
  border-radius: var(--radius-sm);
  background: var(--glass);
  box-shadow: var(--shadow-float), inset 0 0 0 1px var(--glass-edge);
  pointer-events: auto;
}
</style>
