<script setup lang="ts">
const props = defineProps<{
  open: boolean
  title: string
  /** For a list next to details. */
  wide?: boolean
}>()
const emit = defineEmits<{ close: [] }>()

const dialog = ref<HTMLDialogElement>()
const titleId = useId()

watch(() => props.open, (open) => {
  if (open) {
    dialog.value?.showModal()
  }
  else {
    dialog.value?.close()
  }
}, { flush: 'post' })

onMounted(() => {
  if (props.open) {
    dialog.value?.showModal()
  }
})

// Clicks on the backdrop land on the dialog element itself.
function onClick(event: MouseEvent) {
  if (event.target === dialog.value) {
    emit('close')
  }
}
</script>

<template>
  <dialog
    ref="dialog"
    class="dialog"
    :class="{ wide }"
    :aria-labelledby="titleId"
    @cancel.prevent="emit('close')"
    @click="onClick"
  >
    <div class="content">
      <h2 :id="titleId" class="title">
        {{ title }}
      </h2>
      <slot />
      <div v-if="$slots.actions" class="actions">
        <slot name="actions" />
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.dialog {
  width: min(440px, calc(100vw - 32px));
  padding: 0;
  border: 1px solid #000;
  border-radius: var(--radius-lg);
  background: var(--glass-strong);
  color: var(--color-text);
  box-shadow: var(--shadow-float), inset 0 0 0 1px var(--glass-edge);
  /* Closing is immediate. Only the box stays in the page for the backdrop to fade out. */
  transition: display var(--motion-out) allow-discrete, overlay var(--motion-out) allow-discrete;
}

.wide {
  width: min(860px, calc(100vw - 32px));
}

.dialog[open] {
  animation: dialog-in var(--motion) var(--ease-out);
}

.dialog:not([open]) {
  opacity: 0;
  pointer-events: none;
}

.dialog::backdrop {
  background: rgb(0 0 0 / 0.6);
  backdrop-filter: blur(2px);
  opacity: 0;
  transition: opacity var(--motion-out);
}

.dialog[open]::backdrop {
  opacity: 1;
  animation: backdrop-in var(--motion);
}

@keyframes dialog-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}

@keyframes backdrop-in {
  from {
    opacity: 0;
  }
}

.content {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-6) var(--space-6) var(--space-4);
}

.title {
  font-size: var(--text-lg);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--space-2);
  margin-top: var(--space-2);
}
</style>
