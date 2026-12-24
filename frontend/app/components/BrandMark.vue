<script setup lang="ts">
import logoUrl from 'brand/logo.svg'

withDefaults(defineProps<{ size?: number }>(), { size: 32 })
</script>

<template>
  <img :src="logoUrl" :width="size" :height="size" alt="" class="brand-mark">
</template>

<style scoped>
.brand-mark {
  display: block;
  flex: none;
}
</style>
