<script setup lang="ts">
import { d20 } from './icons'

// A die to throw. Afterwards it shows what was rolled, with the die that does not count behind it.
defineProps<{ used: number | null, dropped: number | null, label: string }>()
</script>

<template>
  <button type="button" class="die press" :class="{ two: dropped !== null }" :aria-label="label" :title="label">
    <template v-if="used !== null">
      <span v-if="dropped !== null" class="face dropped">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l9.1 5.25v10.5L12 22.5l-9.1-5.25V6.75z" /></svg>
        <span>{{ dropped }}</span>
      </span>
      <span class="face">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l9.1 5.25v10.5L12 22.5l-9.1-5.25V6.75z" /></svg>
        <span>{{ used }}</span>
      </span>
    </template>
    <UiIcon v-else :icon="d20" :size="22" />
  </button>
</template>

<style scoped>
.die {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 36px;
  flex: none;
  padding: 0;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--color-text-secondary);
}

.die:hover {
  color: var(--saffron-300);
}

.two {
  width: 46px;
}

.face {
  position: relative;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.face svg {
  position: absolute;
  inset: 0;
  fill: var(--espresso-800);
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linejoin: round;
}

.face span {
  position: relative;
}

.dropped {
  margin-right: -10px;
  color: var(--color-text-muted);
  opacity: 0.6;
  scale: 0.86;
}
</style>
