<script setup lang="ts">
import type { SettingDefinition } from '~/plugin-api/types'

// One setting of the core or a plugin: a switch, or a list to choose from.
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
      <select :id="id" v-model="value" class="input select">
        <option v-for="option in definition.options" :key="option.value" :value="option.value">
          {{ t(option.label) }}
        </option>
      </select>
      <UiIcon icon="chevronDown" :size="15" class="arrow" />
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
  position: relative;
  flex: none;
  width: 210px;
}

.select {
  width: 100%;
  padding-right: 32px;
  appearance: none;
}

.arrow {
  position: absolute;
  top: 50%;
  right: 10px;
  translate: 0 -50%;
  color: var(--color-text-secondary);
  pointer-events: none;
}
</style>
