<script setup lang="ts">
import { fileUrl } from '~/lib/api'
import { numbersOf, signed, usedDie } from './combat'
import DieButton from './DieButton.vue'
import { advantage, disadvantage } from './icons'
import NumberField from './NumberField.vue'
import type { Row } from './useInitiative'

// Everything about one fighter: a character, a monster, or a group that rolls once.
const props = defineProps<{
  row: Row
  campaignId: string
  current: boolean
  /** Shows the die and what changes the throw. */
  dnd: boolean
  /** Whether a group acts together, or was split. Null if it cannot change. */
  groupState: 'together' | 'split' | null
}>()
const emit = defineEmits<{
  total: [value: number | null]
  bonus: [value: number]
  advantage: [on: boolean]
  disadvantage: [on: boolean]
  split: [isSplit: boolean]
  remove: []
  roll: []
  /** Enter in the initiative field: save and go on to the next fighter. */
  done: []
}>()

const { t } = useI18n()
const text = (key: string) => t(`plugins.initiative.${key}`)

const name = computed(() => props.row.tokens[0]!.name)
const picture = computed(() => fileUrl(props.campaignId, props.row.tokens[0]!.imageId))
const numbers = computed(() => numbersOf(props.row.tokens))
const dice = computed(() => {
  const { entry: { roll }, advantage: isBetter, disadvantage: isWorse } = props.row
  if (!roll || !('dice' in roll)) {
    return { used: null, dropped: null }
  }
  const used = usedDie(roll.dice, isBetter, isWorse)
  return { used, dropped: isBetter !== isWorse ? roll.dice.find((_, index) => index !== roll.dice.indexOf(used)) ?? null : null }
})
</script>

<template>
  <li class="row" :class="{ current }" :aria-current="current || undefined">
    <div class="portrait">
      <img :src="picture" alt="" draggable="false">
      <button type="button" class="remove press" :aria-label="`${name}: ${text('remove')}`" :title="text('remove')" @click="emit('remove')">
        <UiIcon icon="close" :size="11" />
      </button>
    </div>

    <div class="who">
      <span class="name" :title="name">{{ name }}</span>
      <div v-if="dnd || numbers" class="details">
        <button
          v-if="groupState"
          type="button"
          class="numbers group press"
          :aria-expanded="groupState === 'split'"
          :aria-label="`${name} ${numbers}: ${text(groupState === 'split' ? 'actTogether' : 'actEach')}`"
          :title="text(groupState === 'split' ? 'actTogether' : 'actEach')"
          @click="emit('split', groupState === 'together')"
        >
          {{ numbers }}
          <UiIcon icon="chevron" :size="10" class="fold" />
        </button>
        <span v-else-if="numbers" class="numbers">{{ numbers }}</span>
        <template v-if="dnd">
          <NumberField
            class="bonus"
            :text="signed(row.bonus)"
            :label="`${name}: ${text('bonus')}`"
            :title="text('bonus')"
            @save="emit('bonus', $event ?? 0)"
          />
          <button type="button" class="edge up press" :aria-pressed="row.advantage" :aria-label="text('advantage')" :title="text('advantage')" @click="emit('advantage', !row.advantage)">
            <UiIcon :icon="advantage" :size="11" />
          </button>
          <button type="button" class="edge down press" :aria-pressed="row.disadvantage" :aria-label="text('disadvantage')" :title="text('disadvantage')" @click="emit('disadvantage', !row.disadvantage)">
            <UiIcon :icon="disadvantage" :size="11" />
          </button>
        </template>
      </div>
    </div>

    <DieButton v-if="dnd" v-bind="dice" :label="text(dice.used === null ? 'roll' : 'rollAgain')" @click="emit('roll')" />
    <NumberField
      class="score"
      :text="String(row.score ?? '')"
      inputmode="numeric"
      placeholder="–"
      :data-fighter="row.id"
      :label="`${name}: ${text('name')}`"
      @save="emit('total', $event)"
      @enter="emit('done')"
    />
  </li>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 52px;
  padding: 0 6px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
}

.row:hover {
  background: var(--raise);
}

/* Honey, like the ring around the token. */
.current {
  border-color: color-mix(in srgb, var(--color-accent) 55%, transparent);
  background: color-mix(in srgb, var(--color-accent) 9%, transparent);
}

.portrait {
  position: relative;
  width: 36px;
  height: 36px;
  flex: none;
  border: 1px solid #000;
  border-radius: 50%;
  background: var(--inset);
  box-shadow: 0 0 0 1px var(--color-border-strong);
}

.portrait img {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}

.remove {
  position: absolute;
  top: -5px;
  left: -5px;
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  padding: 0;
  border: 1px solid #000;
  border-radius: 50%;
  background: var(--espresso-700);
  color: var(--color-text);
  opacity: 0;
  transition: opacity 0.12s, background-color 0.12s;
}

/* Easier to hit than it looks. */
.remove::after {
  position: absolute;
  inset: -6px;
  content: '';
}

.row:hover .remove,
.remove:focus-visible {
  opacity: 1;
}

.remove:hover {
  background: var(--color-danger);
}

@media (hover: none) {
  .remove {
    opacity: 1;
  }
}

.who {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.name {
  overflow: hidden;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.details {
  display: flex;
  align-items: center;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.numbers {
  margin-right: 6px;
  white-space: nowrap;
}

.group {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 20px;
  margin: 0 2px 0 -4px;
  padding: 0 2px 0 4px;
  border: none;
  border-radius: 3px;
  background: none;
  color: inherit;
  font-size: inherit;
}

.group:hover {
  background: var(--raise-hover);
  color: var(--color-text);
}

.fold {
  transition: rotate var(--motion) var(--ease-out);
}

.group[aria-expanded='true'] .fold {
  rotate: 90deg;
}

.bonus {
  width: 26px;
  height: 20px;
  margin-left: -3px;
  padding: 0 3px;
  border: none;
  border-radius: 3px;
  background: none;
  color: var(--color-text-secondary);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.numbers + .bonus {
  margin-left: 0;
}

.bonus:hover {
  background: var(--raise-hover);
}

.edge {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: none;
  border-radius: 3px;
  background: none;
  color: var(--espresso-500);
}

.edge:hover {
  background: var(--raise-hover);
  color: var(--color-text);
}

.edge[aria-pressed='true'] :deep(path) {
  fill: currentColor;
}

.up[aria-pressed='true'] {
  color: var(--success);
}

.down[aria-pressed='true'] {
  color: var(--color-danger);
}

.score {
  width: 42px;
  height: 36px;
  flex: none;
  padding: 0;
  border: 1px solid #000;
  border-radius: var(--radius-md);
  background: var(--inset);
  box-shadow: inset 0 0 0 1px var(--color-border);
  color: var(--color-text);
  font-size: 17px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: center;
  transition: box-shadow 0.12s;
}

.score::placeholder {
  color: var(--espresso-600);
}

.score:hover {
  box-shadow: inset 0 0 0 1px var(--color-border-strong);
}

.bonus:focus,
.score:focus {
  outline: none;
  box-shadow: inset 0 0 0 1px var(--saffron-500), var(--glow-primary);
}
</style>
