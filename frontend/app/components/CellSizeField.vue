<script setup lang="ts">
import { parseNumber, UNITS, USUAL_AMOUNTS } from '~/lib/cell-size'
import type { CellSize, Unit } from '~/lib/cell-size'

// What a cell measures: a number and its unit. Without a unit, lengths are counted in cells.
defineProps<{ id: string }>()
const cellSize = defineModel<CellSize>({ required: true })

const { t, locale } = useI18n()
const MAX_AMOUNT = 9999

const amount = computed(() => cellSize.value.amount.toLocaleString(locale.value, { useGrouping: false }))
const units = computed(() => UNITS.map(value => ({ value, label: t(`units.${value}`) })))
const unit = computed({
  get: () => cellSize.value.unit,
  set: (value: Unit) => (cellSize.value = { unit: value, amount: USUAL_AMOUNTS[value] }),
})

function setAmount(event: Event) {
  const input = event.target as HTMLInputElement
  const value = Math.round(parseNumber(input.value) * 100) / 100
  if (value > 0 && value <= MAX_AMOUNT) {
    cellSize.value = { ...cellSize.value, amount: value }
  }
  input.value = amount.value
}
</script>

<template>
  <input
    v-if="unit !== 'cells'"
    :id="id"
    class="input amount"
    :value="amount"
    inputmode="decimal"
    autocomplete="off"
    maxlength="7"
    @focus="($event.target as HTMLInputElement).select()"
    @change="setAmount"
    @keydown.enter="($event.target as HTMLInputElement).blur()"
  >
  <UiSelect :id="unit === 'cells' ? id : undefined" v-model="unit" :options="units" :aria-label="t('units.label')" />
</template>

<style scoped>
.amount {
  flex: none;
  width: 72px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
</style>
