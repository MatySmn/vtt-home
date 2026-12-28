<script setup lang="ts">
import type { OverlayProps } from '~/plugin-api/types'

// What the plugins of the campaign show over the map.
const props = defineProps<OverlayProps>()

const { overlays } = usePlugins()
const shown = computed(() => overlays.value.filter(overlay => overlay.views.includes(props.view)))
</script>

<template>
  <component :is="overlay.component" v-for="overlay in shown" :key="overlay.id" :view="view" />
</template>
