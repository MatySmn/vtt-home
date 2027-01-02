<script setup lang="ts">
import type { CellSize } from '~/lib/cell-size'
import type { SettingDefinition } from '~/plugin-api/types'

// One setting of the core or a plugin: a switch, a list to choose from, or what a cell measures.
defineProps<{ definition: SettingDefinition }>()
const value = defineModel<unknown>({ required: true })

const { t } = useI18n()
const id = useId()
</script>

<template>
  <UiSwitch
    v-if="definition.type === 'boolean'"
    :model-value="value as boolean"
    :label="t(definition.label)"
    :description="definition.description && t(definition.description)"
    @update:model-value="value = $event"
  />
  <div v-else class="choice">
    <label :for="id" class="text">
      <span>{{ t(definition.label) }}</span>
      <span v-if="definition.description" class="hint">{{ t(definition.description) }}</span>
    </label>
    <span class="control">
      <CellSizeField v-if="definition.type === 'cellSize'" :id="id" :model-value="value as CellSize" @update:model-value="value = $event" />
      <UiSelect
        v-else
        :id="id"
        :label="t(definition.label)"
        :model-value="value as string"
        :options="definition.options.map(option => ({ value: option.value, label: t(option.label) }))"
        @update:model-value="value = $event"
      />
    </span>
  </div>
</template>

<style scoped>
.choice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-1) var(--space-4);
  min-height: var(--control-height);
}

.text {
  display: flex;
  flex: 1 1 180px;
  flex-direction: column;
  gap: 2px;
}

.control {
  display: flex;
  flex: none;
  gap: var(--space-2);
  width: 210px;
}
</style>
