<script setup lang="ts">
const { t } = useI18n()
const toasts = useToastsStore()
</script>

<template>
  <TransitionGroup name="toast" tag="div" class="toasts" role="status" aria-live="polite">
    <div v-for="toast in toasts.toasts" :key="toast.id" class="toast" :class="toast.tone">
      <span>{{ toast.text }}</span>
      <UiIconButton icon="close" :label="t('common.close')" size="sm" tooltip="top" @click="toasts.dismiss(toast.id)" />
    </div>
  </TransitionGroup>
</template>

<style scoped>
.toasts {
  position: fixed;
  z-index: 60;
  bottom: calc(var(--space-4) + env(safe-area-inset-bottom));
  left: 50%;
  translate: -50% 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  width: min(480px, calc(100vw - 32px));
  pointer-events: none;
}

.toast {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
  border: 1px solid #000;
  border-radius: var(--radius-lg);
  background: var(--glass-strong);
  box-shadow: var(--shadow-float), inset 0 0 0 1px var(--glass-edge);
  pointer-events: auto;
}

/* The margin takes back the height of a message, so the others move softly. */
.toast-enter-active {
  animation: toast-in var(--motion) var(--ease-out);
}

.toast-leave-active {
  animation: toast-in var(--motion-out) reverse forwards;
  pointer-events: none;
}

@keyframes toast-in {
  from {
    margin-bottom: -52px;
    opacity: 0;
  }
}

.error {
  box-shadow: var(--shadow-float), inset 0 0 0 1px rgb(255 95 86 / 0.5);
}
</style>
