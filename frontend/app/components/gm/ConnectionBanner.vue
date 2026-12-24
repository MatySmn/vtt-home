<script setup lang="ts">
const { t } = useI18n()
const live = useLiveStore()

// Short interruptions are common, so the banner waits a moment before appearing.
const SHOW_AFTER_MS = 1000
const visible = ref(false)
let timer = 0

watch(() => live.status, (status) => {
  clearTimeout(timer)
  if (status === 'reconnecting') {
    timer = window.setTimeout(() => (visible.value = true), SHOW_AFTER_MS)
  }
  else {
    visible.value = false
  }
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <Transition name="pop">
    <div v-if="visible" class="banner float" role="status">
      <UiIcon icon="wifiOff" :size="16" class="icon" />
      {{ t('connection.reconnecting') }}
    </div>
  </Transition>
</template>

<style scoped>
.banner {
  position: absolute;
  z-index: 20;
  top: 52px;
  left: 50%;
  translate: -50% 0;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-4);
  border-color: color-mix(in srgb, var(--warning) 60%, var(--color-border));
  font-size: var(--text-sm);
}

.icon {
  color: var(--warning);
}
</style>
