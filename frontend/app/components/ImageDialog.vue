<script setup lang="ts">
const props = defineProps<{
  title: string
  /** Adds the image at a URL. The signal aborts it when the dialog is closed. */
  addUrl: (url: string, signal: AbortSignal) => Promise<unknown>
  multiple?: boolean
}>()
const emit = defineEmits<{ files: [files: File[]] }>()
const open = defineModel<boolean>('open', { required: true })

const { t } = useI18n()
let request = new AbortController()

watch(open, (isOpen) => {
  request.abort()
  if (isOpen) {
    request = new AbortController()
  }
})

async function loadUrl(url: string) {
  await props.addUrl(url, request.signal)
  open.value = false
}

function addFiles(files: File[]) {
  open.value = false
  emit('files', files)
}
</script>

<template>
  <!-- Files dropped next to the drop zone must not replace the page. -->
  <UiDialog :open="open" :title="title" @close="open = false" @dragover.prevent @drop.prevent>
    <ImagePicker v-if="open" autofocus :multiple="multiple" :load-url="loadUrl" @files="addFiles" />
    <template #actions>
      <UiButton variant="ghost" @click="open = false">
        {{ t('common.cancel') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
