<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<template>
  <section class="tool-card float" :aria-label="title">
    <h2 class="section-title">
      {{ title }}
    </h2>
    <slot />
  </section>
</template>

<style scoped>
.tool-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  width: 264px;
  padding: var(--space-3);
}

.tool-card :deep(.actions) {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}
</style>
