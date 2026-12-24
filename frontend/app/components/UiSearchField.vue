<script setup lang="ts">
defineProps<{ label: string }>()
const model = defineModel<string>({ required: true })

const { t } = useI18n()
const open = ref(false)
const root = ref<HTMLElement>()
const input = ref<HTMLInputElement>()

const focused = () => document.activeElement === input.value

async function show() {
  open.value = true
  await nextTick()
  input.value?.focus()
}

async function close() {
  model.value = ''
  open.value = false
  await nextTick()
  root.value?.querySelector('button')?.focus()
}

/** Leaving an empty field closes it. One with text stays, so a filtered list is never a surprise. */
function onBlur() {
  // Switching to another window also blurs the field, but it keeps the focus.
  if (!model.value.trim() && !focused()) {
    model.value = ''
    open.value = false
  }
}

watch(model, (value) => {
  if (!value && !focused()) {
    open.value = false
  }
})
</script>

<template>
  <div ref="root" class="search" :class="{ open }">
    <UiIconButton v-if="!open" icon="search" :label="label" size="sm" tooltip="left" @click="show" />
    <template v-else>
      <UiIcon icon="search" :size="15" class="icon" />
      <input
        ref="input"
        v-model="model"
        type="search"
        class="input"
        :aria-label="label"
        :placeholder="label"
        autocomplete="off"
        spellcheck="false"
        @blur="onBlur"
        @keydown.esc.prevent.stop="close"
      >
      <!-- Keeps the focus in the field until the click closes it. -->
      <button type="button" class="close" :aria-label="t('search.close')" :title="t('search.close')" @pointerdown.prevent @mousedown.prevent @click="close">
        <UiIcon icon="close" :size="13" />
      </button>
    </template>
  </div>
</template>

<style scoped>
.search {
  position: relative;
  display: flex;
  align-items: center;
}

/* Grows out of the magnifier on the right. The negative edge leaves room for the focus glow. */
.open {
  flex: 1;
  animation: grow var(--motion) var(--ease-out);
}

@keyframes grow {
  from {
    clip-path: inset(0 0 0 calc(100% - 26px));
  }

  to {
    clip-path: inset(-12px);
  }
}

.icon {
  position: absolute;
  left: 8px;
  color: var(--color-text-muted);
  pointer-events: none;
}

.input {
  height: 28px;
  padding: 0 28px;
  font-size: var(--text-sm);
}

.input::placeholder {
  color: var(--color-text-muted);
}

/* The button next to it also closes the search. */
.input::-webkit-search-cancel-button {
  display: none;
}

.close {
  position: absolute;
  right: 3px;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 3px;
  background: none;
  color: var(--color-text-secondary);
}

.close:hover {
  background: var(--raise-hover);
  color: var(--color-text);
}
</style>
