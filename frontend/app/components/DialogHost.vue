<script setup lang="ts">
import { openDialog } from '~/composables/useDialogs'

const { t } = useI18n()
const value = ref('')
const field = ref<{ focus: () => void, select: () => void }>()

watch(openDialog, async (dialog) => {
  value.value = dialog?.value ?? ''
  if (dialog?.kind === 'prompt') {
    await nextTick()
    field.value?.select()
  }
})

function submit() {
  const dialog = openDialog.value
  if (dialog?.kind === 'prompt' && !value.value.trim()) {
    return
  }
  dialog?.resolve(dialog.kind === 'prompt' ? value.value.trim() : '')
}
</script>

<template>
  <UiDialog :open="openDialog !== null" :title="openDialog?.title ?? ''" @close="openDialog?.resolve(null)">
    <form v-if="openDialog" class="body" @submit.prevent="submit">
      <p v-if="openDialog.message" class="message">
        {{ openDialog.message }}
      </p>
      <UiTextField
        v-if="openDialog.kind === 'prompt'"
        ref="field"
        v-model="value"
        :label="t('common.name')"
        autocomplete="off"
      />
      <div class="actions">
        <UiButton variant="ghost" @click="openDialog.resolve(null)">
          {{ t('common.cancel') }}
        </UiButton>
        <UiButton :variant="openDialog.danger ? 'danger' : 'primary'" type="submit">
          {{ openDialog.confirmLabel }}
        </UiButton>
      </div>
    </form>
  </UiDialog>
</template>

<style scoped>
.body {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.message {
  color: var(--color-text-secondary);
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}
</style>
