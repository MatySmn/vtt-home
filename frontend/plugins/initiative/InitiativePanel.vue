<script setup lang="ts">
import FighterRow from './FighterRow.vue'
import OutsideRow from './OutsideRow.vue'
import { useInitiative } from './useInitiative'
import type { Row } from './useInitiative'

// Prepares a fight: who takes part, and their initiative. While it runs, the list follows the order.
const initiative = useInitiative()
const { campaignId, dnd, combat, rows, outside, monsters, emptyMonsters, rolledMonsters, count20, selectedTokens, isMember, setting } = initiative

const { t } = useI18n()
const text = (key: string, values: Record<string, unknown> = {}) => t(`plugins.initiative.${key}`, values)
const dialogs = useDialogs()

const list = ref<HTMLElement>()
/** Kept the fight from starting, until it gets its initiative. */
const missingId = ref<string>()
const missing = computed(() => rows.value.find(row => row.id === missingId.value && row.score === null))

const sections = computed(() => {
  const all = combat.value
    ? [{ id: 'order', rows: rows.value }]
    : [
        { id: 'players', rows: rows.value.filter(row => row.isPlayer) },
        { id: 'monsters', rows: rows.value.filter(row => !row.isPlayer) },
      ]
  return all.filter(section => section.rows.length)
})
const currentId = computed(() => combat.value?.order[combat.value.turn]?.id)
const allSurprised = computed(() => monsters.value.length > 0 && monsters.value.every(row => row.disadvantage))
/** Selected on the map, but not in the fight. */
const selectedOutside = computed(() => selectedTokens.value.filter(token => !isMember(token)))
const fillLabel = computed(() => {
  if (setting('monsters') === 'fixed') {
    return 'fillMonsters'
  }
  return !emptyMonsters.value.length && rolledMonsters.value.length ? 'rerollMonsters' : 'rollMonsters'
})

function scoreFields(): HTMLInputElement[] {
  return [...list.value?.querySelectorAll<HTMLInputElement>('[data-fighter]') ?? []]
}

/** On to the next fighter without a value, so the numbers from the table are typed in quickly. */
async function focusNext(row: Row) {
  const fields = scoreFields()
  const index = fields.findIndex(field => field.dataset.fighter === row.id)
  await nextTick()
  fields.slice(index + 1).find(field => !field.value)?.focus()
}

async function start() {
  missingId.value = (await initiative.start())?.id
  scoreFields().find(field => field.dataset.fighter === missingId.value)?.focus()
}

// Whoever is up stays in sight in a long list.
watch(currentId, () => list.value?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }), { flush: 'post' })

async function end() {
  if (await dialogs.confirm({ title: text('endTitle'), message: text('endMessage'), confirmLabel: text('end') })) {
    initiative.end()
  }
}
</script>

<template>
  <div class="panel">
    <div ref="list" class="list">
      <p v-if="!rows.length && !outside.length" class="nothing">
        {{ text('empty') }}
      </p>
      <section v-for="section in sections" :key="section.id">
        <div class="head">
          <h3 class="section-title">
            {{ combat ? text('round', { round: combat.round }) : text(section.id) }}
          </h3>
          <template v-if="dnd && section.id === 'monsters'">
            <button type="button" class="chip press" :aria-pressed="allSurprised" :title="text('surprisedHint')" @click="initiative.setDisadvantage(monsters, !allSurprised)">
              {{ text('surprised') }}
            </button>
            <button type="button" class="chip press" :disabled="!emptyMonsters.length && !rolledMonsters.length" @click="initiative.rollMonsters()">
              {{ text(fillLabel) }}
            </button>
          </template>
        </div>
        <ul class="rows">
          <FighterRow
            v-for="row in section.rows"
            :key="row.id"
            :row="row"
            :campaign-id="campaignId"
            :current="row.id === currentId"
            :dnd="dnd"
            :group-state="initiative.groupState(row)"
            @total="initiative.setTotal(row, $event)"
            @bonus="initiative.setAbility(row.tokens[0]!.imageId, { bonus: $event })"
            @advantage="initiative.setAdvantage(row, $event)"
            @disadvantage="initiative.setDisadvantage([row], $event)"
            @split="initiative.setSplit(row, $event)"
            @remove="initiative.setMembers(row.tokens, false)"
            @roll="initiative.roll(row)"
            @done="focusNext(row)"
          />
        </ul>
      </section>
      <section v-if="outside.length">
        <div class="head">
          <h3 class="section-title">
            {{ text('outside') }}
          </h3>
          <button v-if="selectedOutside.length" type="button" class="chip ready press" :aria-label="text('addSelected')" :title="text('addSelected')" @click="initiative.setMembers(selectedOutside, true)">
            <UiIcon icon="plus" :size="12" />
            {{ text('selected') }}
          </button>
          <button type="button" class="chip press" :aria-label="text('addAll')" :title="text('addAll')" @click="initiative.setMembers(outside.flatMap(fighter => fighter.tokens), true)">
            <UiIcon icon="plus" :size="12" />
            {{ text('all') }}
          </button>
        </div>
        <ul class="rows">
          <OutsideRow
            v-for="fighter in outside"
            :key="fighter.id"
            :fighter="fighter"
            :campaign-id="campaignId"
            :selected="fighter.tokens.some(token => selectedOutside.includes(token))"
            @click="initiative.setMembers(fighter.tokens, true)"
          />
        </ul>
      </section>
    </div>

    <div v-if="rows.length" class="foot">
      <UiSwitch v-if="dnd" :model-value="count20" :label="text('count20')" @update:model-value="initiative.setCount20($event)" />
      <p v-if="missing" class="problem" role="alert">
        {{ text('missing', { name: missing.tokens[0]!.name }) }}
      </p>
      <UiButton v-if="combat" block @click="end">
        {{ text('end') }}
      </UiButton>
      <UiButton v-else variant="primary" block @click="start">
        {{ text('start') }}
      </UiButton>
    </div>
  </div>
</template>

<style scoped>
.panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.list {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-3);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 0 6px var(--space-2);
}

.nothing {
  margin: var(--space-6) var(--space-2);
  color: var(--color-text-secondary);
  text-align: center;
}

.head {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 6px;
}

.section-title {
  flex: 1;
}

.chip {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 var(--space-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--raise);
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
  font-weight: 600;
  white-space: nowrap;
}

.chip:hover:not(:disabled) {
  border-color: var(--color-border-strong);
  color: var(--color-text);
}

.chip:disabled {
  opacity: 0.45;
}

.chip[aria-pressed='true'],
.ready {
  border-color: var(--saffron-500);
  background: var(--tint-primary);
  color: var(--saffron-300);
}

.rows {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.foot {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-2) 12px 12px;
  border-top: 1px solid var(--glass-edge);
}

.problem {
  color: var(--color-danger);
  font-size: var(--text-sm);
}
</style>
