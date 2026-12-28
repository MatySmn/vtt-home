<script setup lang="ts">
import { fileUrl } from '~/lib/api'
import { numbersOf } from './combat'
import type { Row } from './useInitiative'

// The game master clicks the fighters in the order they act.
const props = defineProps<{ rows: Row[], campaignId: string }>()
const emit = defineEmits<{ decided: [ids: string[]] }>()

const { t } = useI18n()
const chosen = ref<string[]>([])
watch(() => props.rows, () => (chosen.value = []))

function toggle(id: string) {
  chosen.value = chosen.value.includes(id) ? chosen.value.filter(other => other !== id) : [...chosen.value, id]
  const left = props.rows.filter(row => !chosen.value.includes(row.id))
  // The last one is clear.
  if (left.length === 1) {
    emit('decided', [...chosen.value, left[0]!.id])
  }
}
</script>

<template>
  <!-- Closing keeps the order that chance has chosen. -->
  <UiDialog open :title="t('plugins.initiative.tieTitle', { score: rows[0]?.score })" @close="emit('decided', [])">
    <p class="question">
      {{ t('plugins.initiative.tieText') }}
    </p>
    <div class="fighters">
      <button v-for="row in rows" :key="row.id" type="button" class="fighter press" :aria-pressed="chosen.includes(row.id)" @click="toggle(row.id)">
        <span class="portrait">
          <img :src="fileUrl(campaignId, row.tokens[0]!.imageId)" alt="">
          <span v-if="chosen.includes(row.id)" class="place">{{ chosen.indexOf(row.id) + 1 }}</span>
        </span>
        <span class="name">{{ row.tokens[0]!.name }} {{ numbersOf(row.tokens) }}</span>
      </button>
    </div>
  </UiDialog>
</template>

<style scoped>
.question {
  color: var(--color-text-secondary);
}

.fighters {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-2);
  padding-bottom: var(--space-3);
}

.fighter {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  width: 112px;
  padding: var(--space-3) var(--space-1);
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  background: none;
}

.fighter:hover {
  background: var(--raise-hover);
}

.fighter[aria-pressed='true'] {
  border-color: var(--saffron-500);
  background: var(--tint-primary);
}

.portrait {
  position: relative;
}

.portrait img {
  display: block;
  width: 64px;
  height: 64px;
  border: 1px solid #000;
  border-radius: 50%;
  box-shadow: 0 0 0 1px var(--color-border-strong);
  object-fit: cover;
}

.place {
  position: absolute;
  right: -4px;
  bottom: -4px;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 1px solid #000;
  border-radius: 50%;
  background: var(--color-primary);
  color: var(--color-on-primary);
  font-weight: 700;
}

.name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
