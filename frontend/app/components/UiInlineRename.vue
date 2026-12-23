<script setup lang="ts">
// Replaces a name in place: Enter or leaving the field saves, Escape cancels.
const props = defineProps<{ value: string, label: string }>()
const emit = defineEmits<{ save: [name: string], cancel: [] }>()

const name = ref(props.value)
const input = ref<HTMLInputElement>()
let done = false

onMounted(() => {
  input.value?.focus()
  input.value?.select()
})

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
    @blur="finish(true)"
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
