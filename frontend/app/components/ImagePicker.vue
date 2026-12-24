<script setup lang="ts">
import { ApiError } from '~/lib/api'
import { draggingFiles } from '~/lib/campaigns'

// Both ways to add an image, side by side: a file from this device or a URL.
const props = defineProps<{
  /** Loads an image from a URL. An error it throws is shown at the field. */
  loadUrl: (url: string) => Promise<unknown>
  multiple?: boolean
  /** Whether the URL field takes the focus, so pasting works at once. */
  autofocus?: boolean
  /** Marks the drop zone while files are dragged over an area around it. */
  highlighted?: boolean
}>()
const emit = defineEmits<{ files: [files: File[]] }>()

const ACCEPTED_TYPES = 'image/png,image/jpeg,image/webp'

const { t } = useI18n()
const fileInput = ref<HTMLInputElement>()
const urlField = ref<{ focus: () => void }>()
const url = ref('')
const error = ref('')
const loading = ref(false)
const dragging = ref(false)

watch(url, () => (error.value = ''))

onMounted(async () => {
  if (props.autofocus) {
    // A dialog opens in the same tick and would take the focus back.
    await nextTick()
    urlField.value?.focus()
  }
})

function choose(list: FileList | null | undefined) {
  const files = [...(list ?? [])].slice(0, props.multiple ? undefined : 1)
  if (files.length && !loading.value) {
    emit('files', files)
  }
}

function onDragOver(event: DragEvent) {
  if (draggingFiles(event)) {
    event.preventDefault()
    dragging.value = true
  }
}

function onDrop(event: DragEvent) {
  dragging.value = false
  choose(event.dataTransfer?.files)
}

async function submitUrl() {
  const address = url.value.trim()
  if (loading.value) {
    return
  }
  if (!URL.canParse(address)) {
    error.value = t('errors.invalid_url')
    urlField.value?.focus()
    return
  }
  error.value = ''
  loading.value = true
  try {
    await props.loadUrl(address)
  }
  catch (failure) {
    error.value = t(`errors.${failure instanceof ApiError ? failure.code : 'internal'}`)
    urlField.value?.focus()
  }
  finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="picker">
    <!-- Closing the file chooser fires a cancel event, which would also close a dialog around it. -->
    <input
      ref="fileInput"
      type="file"
      class="visually-hidden"
      :accept="ACCEPTED_TYPES"
      :multiple="multiple"
      tabindex="-1"
      aria-hidden="true"
      @cancel.stop
      @change="choose(fileInput?.files)"
    >
    <button
      type="button"
      class="drop-zone"
      :class="{ active: dragging || highlighted }"
      :disabled="loading"
      @click="fileInput?.click()"
      @dragover="onDragOver"
      @dragleave="dragging = false"
      @drop.prevent="onDrop"
    >
      <UiIcon icon="upload" :size="24" class="icon" />
      <span class="action">{{ multiple ? t('imagePicker.chooseImages') : t('imagePicker.chooseImage') }}</span>
      <span class="hint">{{ t('imagePicker.formats') }}</span>
    </button>

    <div class="or">
      {{ t('imagePicker.or') }}
    </div>

    <form novalidate @submit.prevent="submitUrl">
      <UiTextField
        ref="urlField"
        v-model="url"
        type="url"
        :label="t('imagePicker.url')"
        placeholder="https://"
        autocomplete="off"
        :error="error"
      >
        <UiButton type="submit" icon="link" :disabled="loading">
          {{ loading ? t('imagePicker.loading') : t('imagePicker.load') }}
        </UiButton>
      </UiTextField>
    </form>
  </div>
</template>

<style scoped>
.picker {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  width: 100%;
  text-align: left;
}

.drop-zone {
  display: grid;
  justify-items: center;
  gap: var(--space-1);
  padding: var(--space-6) var(--space-4);
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-lg);
  background: var(--inset);
  color: var(--color-text);
  transition: border-color 0.12s, background-color 0.12s;
}

.drop-zone:hover:not(:disabled),
.drop-zone.active {
  border-color: var(--saffron-500);
  background: color-mix(in srgb, var(--saffron-500) 7%, var(--inset));
}

.drop-zone:disabled {
  opacity: 0.45;
}

/* The parts of the button must not end a drag that is still over it. */
.drop-zone > * {
  pointer-events: none;
}

.icon {
  margin-bottom: var(--space-1);
  color: var(--saffron-400);
}

.action {
  font-weight: 600;
}

.or {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.or::before,
.or::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--color-border-strong);
}
</style>
