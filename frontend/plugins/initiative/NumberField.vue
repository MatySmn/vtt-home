<script setup lang="ts">
// A whole number like "19", "+2" or "-1". Enter or leaving the field saves, Escape cancels.
const props = defineProps<{ text: string, label: string }>()
const emit = defineEmits<{
  /** Null if the field was emptied. */
  save: [value: number | null]
  enter: []
}>()

// What is being typed stays, even if the row changes meanwhile.
const draft = ref(props.text)
watch(() => props.text, (text, before) => {
  if (draft.value === before) {
    draft.value = text
  }
})

function onChange() {
  const typed = draft.value.replaceAll(' ', '')
  const match = /^([+\-−]?)(\d{1,3})$/.exec(typed)
  if (match || !typed) {
    emit('save', match && Number(match[2]) * (match[1] && match[1] !== '+' ? -1 : 1))
  }
  void nextTick(() => (draft.value = props.text))
}

function onEnter(event: KeyboardEvent) {
  ;(event.target as HTMLInputElement).blur()
  emit('enter')
}

function onEscape(event: KeyboardEvent) {
  const input = event.target as HTMLInputElement
  draft.value = props.text
  input.value = props.text
  input.blur()
}
</script>

<template>
  <input
    v-model="draft"
    :aria-label="label"
    autocomplete="off"
    maxlength="4"
    @focus="($event.target as HTMLInputElement).select()"
    @change="onChange"
    @keydown.enter.prevent="onEnter"
    @keydown.esc.stop.prevent="onEscape"
  >
</template>
