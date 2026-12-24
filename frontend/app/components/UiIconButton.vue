<script setup lang="ts">
import type { IconName } from '~/lib/icons'

withDefaults(defineProps<{
  /** A name from the icon set, or SVG path data. */
  icon: IconName | string
  /** Accessible name, also shown as tooltip. */
  label: string
  shortcut?: string
  /** Set for toggle buttons. */
  pressed?: boolean
  size?: 'sm' | 'md' | 'lg'
  tooltip?: 'top' | 'right' | 'bottom' | 'left' | 'none'
  /** Renders a link that looks like an icon button. */
  to?: string
}>(), { size: 'md', tooltip: 'bottom' })

const NuxtLink = resolveComponent('NuxtLink')
</script>

<template>
  <component
    :is="to ? NuxtLink : 'button'"
    :to="to"
    :type="to ? undefined : 'button'"
    class="icon-button"
    :class="[size, `tooltip-${tooltip}`]"
    :aria-label="label"
    :aria-pressed="pressed"
    :aria-keyshortcuts="shortcut"
    :data-tooltip="shortcut ? `${label} · ${shortcut}` : label"
  >
    <UiIcon :icon="icon" :size="size === 'sm' ? 15 : size === 'lg' ? 19 : 17" />
    <slot />
  </component>
</template>

<style scoped>
.icon-button {
  position: relative;
  display: inline-grid;
  place-items: center;
  width: var(--control-height);
  height: var(--control-height);
  flex: none;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text-secondary);
  transition: background-color 0.12s, border-color 0.12s, box-shadow 0.12s, color 0.12s, scale 0.12s;
}

.icon-button:hover {
  background: var(--raise-hover);
  color: var(--color-text);
}

.icon-button:active {
  scale: 0.94;
  transition-duration: 0s;
}

.icon-button[aria-pressed='true'] {
  border-color: var(--saffron-500);
  background: var(--tint-primary);
  box-shadow: var(--glow-primary);
  color: var(--saffron-300);
}

.sm {
  width: 26px;
  height: 26px;
}

.lg {
  width: 38px;
  height: 38px;
}

/* The tooltip appears on hover and on keyboard focus. */
.icon-button::after {
  content: attr(data-tooltip);
  position: absolute;
  z-index: 40;
  padding: 3px 8px;
  border: 1px solid #000;
  border-radius: var(--radius-sm);
  background: var(--glass-strong);
  box-shadow: var(--shadow-float);
  color: var(--color-text);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.12s;
}

.icon-button:hover::after,
.icon-button:focus-visible::after {
  opacity: 1;
  transition-delay: 0.35s;
}

/* The popup it opens is in the way of the tooltip. */
.icon-button[aria-expanded='true']::after,
.tooltip-none::after {
  display: none;
}

.tooltip-bottom::after {
  top: calc(100% + 6px);
  left: 50%;
  translate: -50% 0;
}

.tooltip-top::after {
  bottom: calc(100% + 6px);
  left: 50%;
  translate: -50% 0;
}

.tooltip-right::after {
  left: calc(100% + 8px);
  top: 50%;
  translate: 0 -50%;
}

.tooltip-left::after {
  right: calc(100% + 8px);
  top: 50%;
  translate: 0 -50%;
}
</style>
