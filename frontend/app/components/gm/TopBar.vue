<script setup lang="ts">
import type { Campaign, Scene } from '~/lib/types'

defineProps<{
  campaign: Campaign
  scene: Scene | null
}>()

const { t } = useI18n()

/** What plugins show at the top. */
const middle = ref<HTMLElement>()
const middleWidth = ref(0)
const resizeObserver = new ResizeObserver(([entry]) => (middleWidth.value = entry!.contentRect.width))
onMounted(() => resizeObserver.observe(middle.value!))
onBeforeUnmount(() => resizeObserver.disconnect())
</script>

<template>
  <header class="top-bar">
    <GmSceneNav :campaign="campaign" :scene="scene" class="nav" />
    <div class="rest" :style="{ '--middle': `${middleWidth}px` }">
      <div ref="middle" class="middle">
        <PluginOverlays v-if="scene" view="gm" />
      </div>
      <div class="group">
        <GmDisplayButton :campaign="campaign" />
        <UiIconButton :to="`/campaigns/${campaign.id}/settings`" icon="settings" :label="t('settings.title')" tooltip="left" />
      </div>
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

/* Starts so that the middle is in the middle of the screen, and moves aside before the scene tabs get narrower. */
.rest {
  display: flex;
  flex: 0 1000 calc(50% + var(--middle) / 2);
  justify-content: space-between;
  gap: var(--space-3);
}

.middle {
  flex: none;
  height: 34px;
}

.middle > * {
  pointer-events: auto;
}

.nav {
  min-width: 0;
}

.group {
  display: flex;
  flex: none;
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
