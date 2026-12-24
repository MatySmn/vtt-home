<script setup lang="ts">
// The right side bar with icon tabs. Collapsed, only one button is left, which
// reopens it on the last tab, so nothing on the right can be clicked by accident.
const { t } = useI18n()
const { panels } = usePlugins()
const editor = useEditorStore()

const activeId = ref(panels.value[0]?.id)
const active = computed(() => panels.value.find(panel => panel.id === activeId.value) ?? panels.value[0])

function selectTab(id: string) {
  activeId.value = id
  editor.sidePanelOpen = true
}

// Arrow keys move between tabs, as in any tab list.
function onTabKey(event: KeyboardEvent, index: number) {
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  const list = panels.value
  if (step) {
    const next = list[(index + step + list.length) % list.length]!
    selectTab(next.id)
    document.getElementById(`side-tab-${next.id}`)?.focus()
  }
}
</script>

<template>
  <button
    v-if="!editor.sidePanelOpen"
    type="button"
    class="opener"
    :aria-label="t('sidebar.open')"
    :title="t('sidebar.open')"
    @click="editor.sidePanelOpen = true"
  >
    <UiIcon icon="menu" :size="18" />
  </button>

  <aside v-else class="side-panel">
    <div class="tab-bar" role="tablist">
      <button
        v-for="(panel, index) in panels"
        :id="`side-tab-${panel.id}`"
        :key="panel.id"
        type="button"
        role="tab"
        class="tab"
        :aria-selected="panel.id === active?.id"
        :aria-controls="`side-panel-${panel.id}`"
        :aria-label="t(panel.label)"
        :title="t(panel.label)"
        :tabindex="panel.id === active?.id ? 0 : -1"
        @click="selectTab(panel.id)"
        @keydown="onTabKey($event, index)"
      >
        <UiIcon :icon="panel.icon" :size="18" />
      </button>
      <button type="button" class="tab collapse" :aria-label="t('sidebar.collapse')" :title="t('sidebar.collapse')" @click="editor.sidePanelOpen = false">
        <UiIcon icon="chevron" :size="16" />
      </button>
    </div>
    <div
      v-if="active"
      :id="`side-panel-${active.id}`"
      class="content"
      role="tabpanel"
      :aria-labelledby="`side-tab-${active.id}`"
    >
      <div class="heading">
        <h2 class="title">
          {{ t(active.label) }}
        </h2>
        <!-- Panels put their search here with a Teleport. -->
        <div id="side-panel-tools" class="tools" />
      </div>
      <component :is="active.component" />
    </div>
  </aside>
</template>

<style scoped>
.side-panel,
.opener {
  position: absolute;
  z-index: 15;
  top: 52px;
  right: var(--space-2);
  border: 1px solid #000;
  border-radius: var(--radius-sm);
  background: var(--glass);
  box-shadow: var(--shadow-float), inset 0 0 0 1px var(--glass-edge);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.side-panel {
  bottom: var(--space-2);
  display: flex;
  flex-direction: column;
  width: 300px;
}

.opener {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  color: var(--color-text-secondary);
}

.opener:hover {
  box-shadow: var(--shadow-float), var(--glow-hover), inset 0 0 0 1px var(--line-primary);
  color: var(--color-text);
}

.tab-bar {
  display: flex;
  gap: 2px;
  padding: 4px;
  border-bottom: 1px solid var(--glass-edge);
}

.tab {
  display: grid;
  flex: 1;
  place-items: center;
  min-width: 36px;
  height: 34px;
  border: 1px solid transparent;
  border-radius: 3px;
  background: none;
  color: var(--color-text-secondary);
}

.tab:hover {
  color: var(--color-text);
}

.tab[aria-selected='true'] {
  border-color: var(--line-primary);
  background: var(--tint-primary);
  box-shadow: var(--glow-primary);
  color: var(--color-text);
}

.collapse {
  flex: 0 0 30px;
  min-width: 30px;
}

.content {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.heading {
  display: flex;
  align-items: center;
  height: 40px;
  padding: 0 10px 0 12px;
}

.tools {
  display: flex;
  justify-content: flex-end;
}

/* An open search takes the place of the title, so nothing below it moves. */
.heading:has(input) .title {
  position: absolute;
  clip-path: inset(50%);
}

.heading:has(input) .tools {
  flex: 1;
  margin-left: -2px;
}

.title {
  flex: 1;
  font-size: 15px;
  font-weight: 600;
}
</style>
