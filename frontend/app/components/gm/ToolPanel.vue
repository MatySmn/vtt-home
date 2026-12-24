<script setup lang="ts">
const editor = useEditorStore()
const { tools } = usePlugins()

const panel = computed(() => tools.value.find(tool => tool.id === editor.toolId)?.panel)
</script>

<template>
  <div v-if="panel" class="tool-panel">
    <component :is="panel" />
  </div>
</template>

<style scoped>
.tool-panel {
  position: absolute;
  z-index: 10;
  top: 52px;
  left: 56px;
}
</style>
