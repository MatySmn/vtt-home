<script setup lang="ts">
import { icons } from '~/lib/icons'
import type { IconName } from '~/lib/icons'

const props = withDefaults(defineProps<{
  /** A name from the icon set, or SVG path data in the same 24 × 24 style. */
  icon: IconName | string
  size?: number
}>(), { size: 18 })

const path = computed(() => (props.icon in icons ? icons[props.icon as IconName] : props.icon))
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    class="ui-icon"
  >
    <path :d="path" />
  </svg>
</template>

<style scoped>
.ui-icon {
  display: block;
  flex: none;
}
</style>
