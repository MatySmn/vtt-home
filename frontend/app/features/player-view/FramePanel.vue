<script setup lang="ts">
import { displayAspect, wholeMapFrame } from './frame'
import { saveFrame } from './frame-state'

const { t } = useI18n()
const live = useLiveStore()
const editor = useEditorStore()

function showWholeMap() {
  const scene = editor.map?.scene
  if (scene) {
    saveFrame(scene, wholeMapFrame(scene, displayAspect(live.displays)))
  }
}
</script>

<template>
  <div class="frame-panel float">
    <UiButton size="sm" variant="ghost" icon="fit" @click="showWholeMap">
      {{ t('frame.fitMap') }}
    </UiButton>
  </div>
</template>

<style scoped>
.frame-panel {
  display: flex;
  padding: var(--space-1);
}
</style>
