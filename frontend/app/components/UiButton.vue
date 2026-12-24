<script setup lang="ts">
import type { IconName } from '~/lib/icons'

withDefaults(defineProps<{
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  icon?: IconName
  type?: 'button' | 'submit'
  block?: boolean
  /** Renders a link that looks like a button. */
  to?: string
}>(), { variant: 'secondary', size: 'md', type: 'button' })

const NuxtLink = resolveComponent('NuxtLink')
</script>

<template>
  <component
    :is="to ? NuxtLink : 'button'"
    :to="to"
    :type="to ? undefined : type"
    class="button"
    :class="[variant, size, { block }]"
  >
    <UiIcon v-if="icon" :icon="icon" :size="size === 'sm' ? 15 : 17" />
    <slot />
  </component>
</template>

<style scoped>
.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: var(--control-height);
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  background: var(--raise);
  color: var(--color-text);
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  transition: background-color 0.12s, border-color 0.12s, box-shadow 0.12s, color 0.12s, scale 0.12s;
}

.button:hover:not(:disabled) {
  border-color: var(--saffron-500);
  box-shadow: var(--glow-hover);
}

.button:active:not(:disabled) {
  scale: 0.97;
  transition-duration: 0s;
}

.button:disabled {
  opacity: 0.45;
  cursor: default;
}

.sm {
  height: 26px;
  padding: 0 var(--space-2);
  font-size: var(--text-sm);
}

.lg {
  height: 42px;
  padding: 0 var(--space-4);
  font-size: var(--text-md);
}

.block {
  width: 100%;
}

/* The main action: at most one per area. */
.primary {
  border-color: #000;
  background: linear-gradient(var(--saffron-400), var(--saffron-600));
  box-shadow: inset 0 1px 0 rgb(255 240 200 / 0.45);
  color: var(--color-on-primary);
}

.primary:hover:not(:disabled) {
  border-color: #000;
  background: linear-gradient(var(--saffron-300), var(--saffron-500));
  box-shadow: var(--glow-primary), inset 0 1px 0 rgb(255 240 200 / 0.55);
}

.ghost {
  border-color: transparent;
  background: transparent;
  color: var(--color-text-secondary);
}

.ghost:hover:not(:disabled) {
  border-color: var(--color-border-strong);
  background: var(--raise-hover);
  box-shadow: none;
  color: var(--color-text);
}

.danger {
  color: var(--color-danger);
}

.danger:hover:not(:disabled) {
  border-color: var(--color-danger);
  box-shadow: 0 0 8px rgb(255 95 86 / 0.45);
}
</style>
