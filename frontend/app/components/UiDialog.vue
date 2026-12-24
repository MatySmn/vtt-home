<script setup lang="ts">
const props = defineProps<{
  open: boolean
  title: string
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
}

.dialog::backdrop {
  background: rgb(0 0 0 / 0.6);
  backdrop-filter: blur(2px);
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
  justify-content: flex-end;
  gap: var(--space-2);
  margin-top: var(--space-2);
}
</style>
