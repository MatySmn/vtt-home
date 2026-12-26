<script setup lang="ts">
import { tokensOfScene } from '~/lib/live-state'
import { isTaken, parseLabel, tokenLabel } from '~/lib/numbering'
import type { Token } from '~/lib/types'
import { setTokenNumber } from './tokens'

// Looks like the badge on the token. Enter or leaving the field saves, Escape cancels.
const props = defineProps<{ token: Token, campaignId: string }>()

const { t } = useI18n()
const live = useLiveStore()
const messageId = useId()

const label = computed(() => tokenLabel(props.token))
const text = ref(label.value)
watch([label, () => props.token.id], () => (text.value = label.value))

const number = computed(() => parseLabel(text.value))
const problem = computed(() => {
  if (!number.value) {
    return t('tokens.numberInvalid')
  }
  const taken = live.state && isTaken(tokensOfScene(live.state, props.token.sceneId), props.token, number.value)
  return taken ? t('tokens.numberTaken', { label: text.value.trim() }) : ''
})

/** Leaving the field with something that cannot be saved brings the old number back. */
function save() {
  if (number.value && !problem.value && tokenLabel({ ...number.value, isPlayer: false }) !== label.value) {
    setTokenNumber(props.campaignId, props.token, number.value)
  }
  text.value = label.value
}

function onEnter(event: KeyboardEvent) {
  if (!problem.value) {
    (event.target as HTMLInputElement).blur()
  }
}

function onEscape(event: KeyboardEvent) {
  text.value = label.value
  ;(event.target as HTMLInputElement).blur()
}
</script>

<template>
  <span class="number">
    <span :id="messageId" class="problem" aria-live="polite">{{ problem }}</span>
    <input
      v-model="text"
      class="badge"
      autocomplete="off"
      spellcheck="false"
      maxlength="6"
      placeholder="–"
      :aria-label="t('tokens.number')"
      :title="t('tokens.number')"
      :aria-invalid="Boolean(problem)"
      :aria-describedby="messageId"
      @focus="($event.target as HTMLInputElement).select()"
      @blur="save"
      @keydown.enter.prevent="onEnter"
      @keydown.esc.stop.prevent="onEscape"
    >
  </span>
</template>

<style scoped>
.number {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
}

.badge {
  width: 40px;
  height: 24px;
  padding: 0 4px;
  border: 1.5px solid var(--espresso-400);
  border-radius: 12px;
  background: var(--espresso-950);
  color: var(--color-text);
  font-size: var(--text-md);
  font-weight: 700;
  text-align: center;
  transition: border-color 0.12s;
}

.badge:hover {
  border-color: var(--espresso-200);
}

.badge:focus {
  outline: none;
  border-color: var(--saffron-500);
  box-shadow: var(--glow-primary);
}

.badge[aria-invalid='true'] {
  border-color: var(--color-danger);
  box-shadow: none;
}

.problem {
  color: var(--color-danger);
  font-size: var(--text-sm);
  white-space: nowrap;
}
</style>
