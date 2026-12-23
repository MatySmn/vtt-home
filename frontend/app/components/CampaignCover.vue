<script setup lang="ts">
import { fileUrl } from '~/lib/api'

const props = defineProps<{
  campaignId: string
  coverImageId: string | null
}>()

// Each campaign without a cover gets one of these warm tones, always the same one.
const PLACEHOLDER_HUES = [38, 18, 350, 95, 200]

const hue = computed(() => {
  let hash = 0
  for (const char of props.campaignId) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  }
  return PLACEHOLDER_HUES[hash % PLACEHOLDER_HUES.length]
})
</script>

<template>
  <div class="cover">
    <img v-if="coverImageId" :src="fileUrl(campaignId, coverImageId)" alt="" class="image" draggable="false">
    <div v-else class="placeholder" :style="{ '--hue': hue }">
      <BrandMark :size="72" class="watermark" />
    </div>
    <slot />
  </div>
</template>

<style scoped>
.cover {
  position: relative;
  overflow: hidden;
  background: var(--espresso-950);
}

.image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.placeholder {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background:
    linear-gradient(rgb(239 224 194 / 0.04) 1px, transparent 1px) 0 0 / 28px 28px,
    linear-gradient(90deg, rgb(239 224 194 / 0.04) 1px, transparent 1px) 0 0 / 28px 28px,
    radial-gradient(ellipse at 30% 20%, hsl(var(--hue) 40% 24%), hsl(var(--hue) 30% 8%) 75%);
}

.watermark {
  width: 30%;
  max-width: 120px;
  height: auto;
  opacity: 0.22;
  filter: grayscale(0.3);
}
</style>
