<script setup lang="ts" generic="T extends string">
defineProps<{ options: { value: T, label: string }[] }>()
const value = defineModel<T>({ required: true })

defineOptions({ inheritAttrs: false })
</script>

<template>
  <span class="select-box">
    <select v-model="value" v-bind="$attrs" class="input select">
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
