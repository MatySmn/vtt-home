<script setup lang="ts">
defineProps<{
  title: string
  /** The wiki page that explains the tool. */
  wiki?: string
}>()

const { t } = useI18n()
</script>

<template>
  <section class="tool-card float" :aria-label="title">
    <div class="head">
      <h2 class="section-title">
        {{ title }}
      </h2>
      <!-- In a new tab, so the map stays as it is. -->
      <UiIconButton v-if="wiki" :to="`/wiki/${wiki}`" target="_blank" icon="info" :label="t('wiki.read')" size="sm" tooltip="right" class="info" />
    </div>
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

.head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.section-title {
  flex: 1;
}

/* Takes no more height than the title. */
.info {
  margin: -6px -5px -6px 0;
  color: var(--color-text-muted);
}

.info:hover {
  color: var(--color-text);
}
</style>
