<script setup lang="ts">
import { fileUrl } from '~/lib/api'
import { isShortcut } from '~/lib/typing'
import type { OverlayProps } from '~/plugin-api/types'
import { numbersOf } from './combat'
import type { ShownTurn } from './combat'
import TieDialog from './TieDialog.vue'
import { tie, useInitiative } from './useInitiative'

// The order as a small row of pictures at the edge of the screen. The large one
// in front is up. After the turn it leaves and comes back at the end.
const props = defineProps<OverlayProps>()

const { t } = useI18n()
const { scene, campaignId, tokens, combat, setting, join, next, previous } = useInitiative()
const isGM = computed(() => props.view === 'gm')
const showsRound = computed(() => Boolean(setting('round')))

// Sizes in em of the bar. They have to match the styles below.
const CURRENT = 2.1
const TURN = 1.6
const ROUND = 1.7
const GAP = 0.35
/** The padding, the round in front and the buttons. */
const AROUND = { gm: 6.5, display: 3.5 }
const GM_FONT_PX = 19
const DISPLAY_FONT_PX = 15
/** For players who sit further away. */
const SIZES = { small: 1, medium: 1.4, large: 1.9 }
/** What the campaign menu, the open scene and the buttons need in the top row of the game master. */
const TOP_ROW_PX = 620
const DISPLAY_MARGIN_PX = 40

const windowSize = reactive({ width: window.innerWidth, height: window.innerHeight })
const onResize = () => Object.assign(windowSize, { width: window.innerWidth, height: window.innerHeight })

/** The shared display is read from further away, so the bar grows with the screen. */
const fontSize = computed(() => isGM.value
  ? GM_FONT_PX
  : DISPLAY_FONT_PX * SIZES[setting('size') as keyof typeof SIZES] * Math.min(3, Math.max(0.9, Math.min(windowSize.width / 1250, windowSize.height / 720))))

interface Item {
  key: string
  /** Starts a new round instead of being a turn. */
  round?: number
  turn?: ShownTurn
}

/** One full pass from the current turn on, with a mark where the next round starts. */
const items = computed<Item[]>(() => {
  if (!combat.value) {
    return []
  }
  const { round, turn: current, order } = combat.value
  // An item belongs to one turn of one round, so the one that wraps around is a new one.
  const turns = (list: ShownTurn[], inRound: number) => list.map((turn): Item => ({ key: `${turn.id} ${inRound}`, turn }))
  return [
    ...turns(order.slice(current), round),
    // Without a turn behind it, the mark only keeps the buttons in their place.
    ...(showsRound.value && (isGM.value || current > 0) ? [{ key: `round ${round + 1}`, round: round + 1 }] : []),
    ...turns(order.slice(0, current), round + 1),
  ]
})

const widthOf = (item: Item, index: number) => (item.round ? ROUND : index ? TURN : CURRENT)
const widthOfAll = (list: Item[]) => list.reduce((sum, item, index) => sum + widthOf(item, index) + GAP, -GAP)

/** As many as fit next to each other. */
const shown = computed(() => {
  const outside = isGM.value ? TOP_ROW_PX : DISPLAY_MARGIN_PX
  const available = (windowSize.width - outside) / fontSize.value - AROUND[props.view]
  let count = items.value.length
  while (count > 1 && widthOfAll(items.value.slice(0, count)) > available) {
    count--
  }
  return items.value.slice(0, count)
})
const hiddenCount = computed(() => items.value.slice(shown.value.length).filter(item => item.turn).length)

const edge = computed(() => (isGM.value ? 'top' : setting('display') as string))

const labelOf = ({ tokens }: ShownTurn) => tokens[0]
  ? `${tokens[0].name} ${numbersOf(tokens)}`.trim()
  : t('plugins.initiative.count20')

/** Leaving items give up their place at once, so they need to know where they were. */
function keepPlace(element: Element) {
  if (element instanceof HTMLElement) {
    element.style.left = `${element.offsetLeft}px`
  }
}

// Whoever is placed in the middle of a fight and takes part gets a turn.
watch([() => scene.value?.id, tokens], ([sceneId, now], [sceneBefore, before]) => {
  if (isGM.value && combat.value && sceneId === sceneBefore) {
    const known = new Set(before.map(token => token.id))
    join(now.filter(token => !known.has(token.id)))
  }
})

function onKeyDown(event: KeyboardEvent) {
  if (combat.value && event.key.toLowerCase() === 'n' && isShortcut(event)) {
    event.preventDefault()
    if (event.shiftKey) {
      previous()
    }
    else {
      next()
    }
  }
}

onMounted(() => {
  window.addEventListener('resize', onResize)
  if (isGM.value) {
    window.addEventListener('keydown', onKeyDown)
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  window.removeEventListener('keydown', onKeyDown)
})
</script>

<template>
  <Transition name="bar">
    <section v-if="combat && edge !== 'hidden'" class="bar" :class="[view, edge]" :style="{ fontSize: `${fontSize}px` }" :aria-label="t('plugins.initiative.name')">
      <button
        v-if="isGM"
        type="button"
        class="step press"
        :disabled="combat.round === 1 && combat.turn === 0"
        :aria-label="t('plugins.initiative.previous')"
        :title="`${t('plugins.initiative.previous')} · ⇧N`"
        @click="previous()"
      >
        <UiIcon icon="chevron" :size="16" class="back" />
      </button>
      <span v-if="showsRound" class="round" aria-live="polite" :aria-label="t('plugins.initiative.round', { round: combat.round })">
        {{ t('plugins.initiative.roundShort', { round: combat.round }) }}
      </span>
      <TransitionGroup name="turn" tag="ol" class="turns" :style="{ width: `${widthOfAll(shown)}em` }" @before-leave="keepPlace">
        <li
          v-for="(item, index) in shown"
          :key="item.key"
          class="item"
          :class="{ mark: item.round, turn: item.turn, current: index === 0 }"
          :aria-current="index === 0 || undefined"
          :title="isGM && item.turn ? labelOf(item.turn) : undefined"
        >
          <template v-if="item.round">
            {{ t('plugins.initiative.roundShort', { round: item.round }) }}
          </template>
          <span v-else-if="item.turn?.count20" class="count20">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l9.1 5.25v10.5L12 22.5l-9.1-5.25V6.75z" /></svg>
            <span>20</span>
          </span>
          <template v-else-if="item.turn">
            <img :src="fileUrl(campaignId, item.turn.tokens[0]!.imageId)" alt="" draggable="false">
            <span v-if="numbersOf(item.turn.tokens)" class="numbers" :class="{ long: numbersOf(item.turn.tokens).length > 3 }">{{ numbersOf(item.turn.tokens) }}</span>
          </template>
        </li>
      </TransitionGroup>
      <span v-if="hiddenCount" class="more">+{{ hiddenCount }}</span>
      <button
        v-if="isGM"
        type="button"
        class="step next press"
        :aria-label="t('plugins.initiative.next')"
        :title="`${t('plugins.initiative.next')} · N`"
        @click="next()"
      >
        <UiIcon icon="chevron" :size="18" />
      </button>
    </section>
  </Transition>
  <TieDialog v-if="isGM && tie" :rows="tie.rows" :campaign-id="campaignId" @decided="tie?.resolve($event)" />
</template>

<style scoped>
/* Hangs from the edge of the screen, and the map shines through. */
.bar {
  position: relative;
  z-index: 9;
  display: flex;
  align-items: center;
  gap: 0.35em;
  height: 2.2em;
  padding: 0 0.6em;
  border-radius: 0 0 0.7em 0.7em;
  background: color-mix(in srgb, var(--espresso-950) 64%, transparent);
  box-shadow: 0 0.1em 0.8em rgb(0 0 0 / 0.45), inset 0 0 0 1px var(--glass-edge);
  backdrop-filter: blur(10px) saturate(1.3);
  -webkit-backdrop-filter: blur(10px) saturate(1.3);
  color: var(--color-text);
}

.display {
  position: absolute;
  left: 50%;
  translate: -50% 0;
  pointer-events: none;
}

.display.top {
  top: 0;
}

.display.bottom {
  bottom: 0;
  border-radius: 0.7em 0.7em 0 0;
}

/* As high as the row with the scene tabs, from the edge of the screen on. */
.gm {
  height: 42px;
  margin-top: calc(-1 * var(--space-2));
  padding: 0 4px;
  background: var(--glass);
}

.round,
.mark {
  color: var(--espresso-200);
  font-size: 0.75em;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: center;
  white-space: nowrap;
}

.round {
  min-width: 1.8em;
}

.turns {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.35em;
  height: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
  transition: width 0.32s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.item {
  flex: none;
  transition:
    transform 0.32s cubic-bezier(0.2, 0.8, 0.2, 1),
    width 0.32s cubic-bezier(0.2, 0.8, 0.2, 1),
    height 0.32s cubic-bezier(0.2, 0.8, 0.2, 1),
    translate 0.32s cubic-bezier(0.2, 0.8, 0.2, 1),
    opacity 0.32s,
    box-shadow 0.32s;
}

.turn {
  position: relative;
  width: 1.6em;
  height: 1.6em;
  border-radius: 50%;
}

/* Hangs a little out of the bar. */
.current {
  width: 2.1em;
  height: 2.1em;
  translate: 0 0.25em;
  box-shadow: 0 0 0 0.12em var(--color-accent), 0 0 0.8em 0.1em rgb(249 210 112 / 0.55);
}

.bottom .current {
  translate: 0 -0.25em;
}

.turn img {
  display: block;
  width: 100%;
  height: 100%;
  border: 1px solid #000;
  border-radius: 50%;
  background: var(--espresso-900);
  object-fit: cover;
}

.count20 {
  position: relative;
  display: grid;
  place-items: center;
  height: 100%;
  color: var(--saffron-300);
}

.count20 svg {
  position: absolute;
  inset: 0;
  fill: var(--espresso-900);
  stroke: currentColor;
  stroke-width: 1.4;
  stroke-linejoin: round;
}

.count20 span {
  position: relative;
  font-size: 0.7em;
  font-weight: 700;
}

/* Looks like the number on the token. */
.numbers {
  position: absolute;
  right: -0.35em;
  bottom: -0.25em;
  min-width: 1.45em;
  padding: 0 0.3em;
  border: 1px solid var(--espresso-200);
  border-radius: 1em;
  background: #000;
  color: #fff;
  font-size: 0.66em;
  font-weight: 700;
  line-height: 1.3;
  text-align: center;
  white-space: nowrap;
}

/* Several tokens, like 1a–d. In the middle, so it stays clear of its neighbors. */
.long {
  right: 50%;
  padding: 0 0.25em;
  font-size: 0.58em;
  translate: 50% 0;
}

.mark {
  /* 1.7em of the bar */
  width: 2.267em;
}

.more {
  color: var(--espresso-200);
  font-size: 0.75em;
  font-weight: 700;
}

.step {
  display: grid;
  place-items: center;
  width: 30px;
  height: 34px;
  padding: 0;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--color-text-secondary);
}

.step:hover:not(:disabled) {
  background: var(--raise-hover);
  color: var(--color-text);
}

.step:disabled {
  opacity: 0.3;
}

.back {
  rotate: 180deg;
}

.next {
  width: 34px;
  background: linear-gradient(var(--saffron-400), var(--saffron-600));
  box-shadow: inset 0 1px 0 rgb(255 240 200 / 0.45);
  color: var(--color-on-primary);
}

.next:hover:not(:disabled) {
  background: linear-gradient(var(--saffron-300), var(--saffron-500));
  color: var(--color-on-primary);
}

/* Whoever was up leaves over the edge and comes back at the end. */
.turn-enter-from,
.turn-leave-to {
  opacity: 0;
  transform: translateX(1.5em);
}

.current.turn-enter-from,
.current.turn-leave-to {
  transform: translateY(-2em);
}

.bottom .current.turn-enter-from,
.bottom .current.turn-leave-to {
  transform: translateY(2em);
}

.turn-enter-active {
  transition-delay: 0.1s;
}

.turn-leave-active {
  position: absolute;
  z-index: 1;
}

.bar-enter-active,
.bar-leave-active {
  transition: opacity 0.3s, transform 0.3s var(--ease-out);
}

.bar-enter-from,
.bar-leave-to {
  opacity: 0;
  transform: translateY(-100%);
}

.bottom.bar-enter-from,
.bottom.bar-leave-to {
  transform: translateY(100%);
}

@media (prefers-reduced-motion: reduce) {
  .item,
  .turns,
  .turn-enter-active,
  .turn-leave-active,
  .bar-enter-active,
  .bar-leave-active {
    transition: none;
  }
}
</style>
