<script setup lang="ts">
// Replaces a name in place: Enter or leaving the field saves, Escape cancels.
const props = defineProps<{ value: string, label: string }>()
const emit = defineEmits<{ save: [name: string], cancel: [] }>()

const name = ref(props.value)
const input = ref<HTMLInputElement>()
let done = false
/** Whether a mouse button is down. A tap counts too, because it ends with mouse events. */
let pressed = false

onMounted(() => {
  input.value?.focus()
  input.value?.select()
  window.addEventListener('mousedown', onPress, true)
  window.addEventListener('mouseup', onRelease, true)
})
onBeforeUnmount(() => {
  window.removeEventListener('mousedown', onPress, true)
  window.removeEventListener('mouseup', onRelease, true)
})

function onPress() {
  pressed = true
}

function onRelease() {
  pressed = false
}

/**
 * A new name can sort the list again. If a press elsewhere ends the renaming,
 * the name waits for the click, or the row would move away under the pointer.
 */
function onBlur() {
  if (!pressed) {
    finish(true)
    return
  }
  const save = () => {
    window.removeEventListener('click', save, true)
    finish(true)
  }
  window.addEventListener('click', save, true)
  // Without a click, for example after a drag, the release is enough.
  window.addEventListener('mouseup', () => setTimeout(save), { capture: true, once: true })
}

function finish(save: boolean) {
  if (done) {
    return
  }
  done = true
  const trimmed = name.value.trim()
  if (save && trimmed && trimmed !== props.value) {
    emit('save', trimmed)
  }
  else {
    emit('cancel')
  }
}
</script>

<template>
  <input
    ref="input"
    v-model="name"
    class="input inline-rename"
    :aria-label="label"
    maxlength="100"
    @keydown.enter.prevent="finish(true)"
    @keydown.esc.prevent.stop="finish(false)"
    @blur="onBlur"
    @pointerdown.stop
    @click.stop
  >
</template>

<style scoped>
.inline-rename {
  height: 26px;
  font-weight: 600;
}
</style>
