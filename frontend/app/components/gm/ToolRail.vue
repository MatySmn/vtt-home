<script setup lang="ts">
import { showWholeMap } from '~/features/player-view/frame-state'

const { t } = useI18n()
const editor = useEditorStore()
const { tools } = usePlugins()

function showPlayersWholeMap() {
  if (editor.map?.scene) {
    showWholeMap(editor.map.scene)
  }
}
</script>

<template>
  <nav class="tool-rail" :aria-label="t('map.label')">
    <button
      v-for="tool in tools"
      :key="tool.id"
      type="button"
      class="control"
      :aria-pressed="editor.toolId === tool.id"
      :aria-label="t(tool.label)"
      :aria-keyshortcuts="tool.shortcut"
      :data-tip="tool.shortcut ? `${t(tool.label)} (${tool.shortcut})` : t(tool.label)"
      @click="editor.toolId = tool.id"
    >
      <UiIcon :icon="tool.icon" :size="20" />
    </button>
    <span class="separator" aria-hidden="true" />
    <button
      type="button"
      class="control small"
      :aria-label="t('frame.showWholeMap')"
      :data-tip="t('frame.showWholeMap')"
      @click="showPlayersWholeMap"
    >
      <UiIcon icon="fit" :size="18" />
    </button>
  </nav>
</template>

<style scoped>
.tool-rail {
  position: absolute;
  z-index: 10;
  top: 52px;
  left: var(--space-2);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
}

/* Each tool is its own small pane of glass, as in the prototype. */
.control {
  position: relative;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 1px solid #000;
  border-radius: var(--radius-sm);
  background: var(--glass);
  box-shadow: var(--shadow-float), inset 0 0 0 1px var(--glass-edge);
  color: var(--color-text-secondary);
  transition: box-shadow 0.12s, color 0.12s, border-color 0.12s, scale 0.12s;
}

.control:hover {
  box-shadow: var(--shadow-float), var(--glow-hover), inset 0 0 0 1px var(--line-primary);
  color: var(--color-text);
}

.control:active {
  scale: 0.94;
  transition-duration: 0s;
}

.control[aria-pressed='true'] {
  border-color: var(--saffron-500);
  box-shadow: var(--glow-primary), inset 0 0 0 1px var(--line-primary);
  color: var(--saffron-200);
}

.small {
  width: 36px;
  height: 36px;
}

.separator {
  width: 28px;
  height: 1px;
  margin: 2px 0;
  background: var(--color-border-strong);
}

.control[data-tip]::after {
  content: attr(data-tip);
  position: absolute;
  z-index: 5;
  top: 50%;
  left: calc(100% + 8px);
  translate: 0 -50%;
  padding: 4px 8px;
  border: 1px solid #000;
  border-radius: 3px;
  background: var(--glass-strong);
  box-shadow: var(--shadow-float);
  color: var(--color-text);
  font-size: 13px;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.12s;
}

.control[data-tip]:hover::after,
.control[data-tip]:focus-visible::after {
  opacity: 1;
  transition-delay: 0.35s;
}

@media (pointer: coarse) {
  .control[data-tip]::after {
    display: none;
  }
}
</style>
