<script setup lang="ts">
defineProps<{
  label: string
  description?: string
}>()
const checked = defineModel<boolean>({ required: true })
</script>

<template>
  <button type="button" role="switch" class="switch" :aria-checked="checked" @click="checked = !checked">
    <span class="text">
      <span class="label">{{ label }}</span>
      <span v-if="description" class="description">{{ description }}</span>
    </span>
    <span class="track" aria-hidden="true"><span class="thumb" /></span>
  </button>
</template>

<style scoped>
.switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  width: 100%;
  min-height: var(--control-height);
  padding: 0;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  text-align: left;
}

.text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.description {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.track {
  position: relative;
  width: 34px;
  height: 20px;
  flex: none;
  border: 1px solid #000;
  border-radius: 10px;
  background: var(--inset);
  box-shadow: inset 0 0 0 1px var(--color-border-strong);
  transition: background-color 0.15s, box-shadow 0.15s;
}

.thumb {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--color-text-secondary);
  transition: translate 0.15s, background-color 0.15s;
}

.switch[aria-checked='true'] .track {
  background: linear-gradient(var(--saffron-400), var(--saffron-600));
  box-shadow: var(--glow-hover);
}

.switch[aria-checked='true'] .thumb {
  background: var(--saffron-950);
  translate: 14px 0;
}
</style>
