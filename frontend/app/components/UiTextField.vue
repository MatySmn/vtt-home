<script setup lang="ts">
withDefaults(defineProps<{
  label: string
  type?: 'text' | 'password' | 'number' | 'url'
  autocomplete?: string
  step?: number
  min?: number
  error?: string
  placeholder?: string
}>(), { type: 'text' })

const model = defineModel<string | number>({ required: true })
const id = useId()
const input = ref<HTMLInputElement>()

defineExpose({ focus: () => input.value?.focus(), select: () => input.value?.select() })
</script>

<template>
  <div class="field">
    <label :for="id" class="label">{{ label }}</label>
    <div class="control">
      <input
        :id="id"
        ref="input"
        v-model="model"
        class="input"
        :type="type"
        :placeholder="placeholder"
        :autocomplete="autocomplete"
        :step="step"
        :min="min"
        :aria-invalid="error ? true : undefined"
        :aria-describedby="error ? `${id}-error` : undefined"
      >
      <!-- A button that belongs to the field. -->
      <slot />
    </div>
    <p v-if="error" :id="`${id}-error`" class="error" role="alert">
      {{ error }}
    </p>
  </div>
</template>

<style scoped>
.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.label {
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}

.control {
  display: flex;
  gap: var(--space-2);
}

.input[aria-invalid='true'] {
  border-color: var(--color-danger);
}

.error {
  color: var(--color-danger);
  font-size: var(--text-sm);
}
</style>
