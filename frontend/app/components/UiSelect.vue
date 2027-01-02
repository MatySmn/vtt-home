<script setup lang="ts" generic="T extends string">
defineProps<{ id?: string, label: string, options: { value: T, label: string }[] }>()
const value = defineModel<T>({ required: true })
</script>

<template>
  <span class="select-box">
    <select :id="id" v-model="value" class="input select" :aria-label="label">
      <option v-for="option in options" :key="option.value" :value="option.value">
        {{ option.label }}
      </option>
    </select>
    <UiIcon icon="chevronDown" :size="15" class="arrow" />
  </span>
</template>

<style scoped>
.select-box {
  position: relative;
  flex: 1;
  min-width: 0;
}

.select {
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
