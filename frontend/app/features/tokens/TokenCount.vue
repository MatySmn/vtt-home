<script setup lang="ts">
// How many tokens the next click places: buttons for a few, typing for many.
const props = defineProps<{ max: number }>()
const count = defineModel<number>({ required: true })

const { t } = useI18n()

function set(value: number) {
  count.value = Math.min(props.max, Math.max(1, Math.round(value) || 1))
}

function onChange(event: Event) {
  const input = event.target as HTMLInputElement
  set(Number(input.value))
  input.value = String(count.value)
}
</script>

<template>
  <div class="count" role="group" :aria-label="t('tokens.count')">
    <button type="button" :aria-label="t('tokens.fewer')" :disabled="count <= 1" @click="set(count - 1)">
      <UiIcon icon="minus" :size="13" />
    </button>
    <input
      :value="count"
      inputmode="numeric"
      autocomplete="off"
      maxlength="3"
      :aria-label="t('tokens.count')"
      @focus="($event.target as HTMLInputElement).select()"
      @change="onChange"
      @keydown.enter="($event.target as HTMLInputElement).blur()"
    >
    <button type="button" :aria-label="t('tokens.more')" :disabled="count >= max" @click="set(count + 1)">
      <UiIcon icon="plus" :size="13" />
    </button>
  </div>
</template>

<style scoped>
.count {
  display: flex;
  align-items: center;
  height: 28px;
  border: 1px solid #000;
  border-radius: var(--radius-md);
  background: var(--inset);
  box-shadow: inset 0 0 0 1px var(--color-border);
}

button {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--color-text-secondary);
}

button:hover:not(:disabled) {
  color: var(--color-text);
}

button:disabled {
  opacity: 0.35;
}

input {
  width: 32px;
  height: 26px;
  padding: 0;
  border: none;
  background: none;
  color: var(--color-text);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

input:focus {
  outline: none;
  color: var(--saffron-300);
}
</style>
