<script setup lang="ts">
import { GUIDE_STEPS, placeCard } from '~/lib/guide'
import type { Point, Rect } from '~/lib/types'
import type { Insets } from '~/map/camera'
import { rememberGuide } from './guide'
import GuidePicture from './GuidePicture.vue'

// Leads through the interface. It only points at things: the dialog keeps every
// click and key away from the campaign.
const props = defineProps<{
  /** The edges of the map covered by floating panels. */
  insets: Insets
}>()
const emit = defineEmits<{ close: [] }>()

const RING_GAP_PX = 3

const { t } = useI18n()
const editor = useEditorStore()

const dialog = ref<HTMLDialogElement>()
const card = ref<HTMLElement>()
const nextButton = ref<{ $el: HTMLElement }>()
const titleId = useId()
const textId = useId()

const index = ref(0)
const step = computed(() => GUIDE_STEPS[index.value]!)
const isLast = computed(() => index.value === GUIDE_STEPS.length - 1)

const spot = ref<Rect & { onMap: boolean }>()
const cardPlace = ref<Point>()
/** The first step appears in place; only later ones move there. */
const moves = ref(false)

const sidePanelWasOpen = editor.sidePanelOpen
let tabBefore: HTMLElement | null = null
let scrollBefore = 0
const panelList = () => document.querySelector('.side-panel .list')

/** Shows what the step talks about. The guide puts the side panel back when it ends. */
async function prepare() {
  const { panel } = step.value
  editor.sidePanelOpen = true
  await nextTick()
  const tab = panel && document.getElementById(`side-tab-${panel}`)
  // Another tab would drop what is typed into the search, so a search stays open.
  if (tab && !document.querySelector('#side-panel-tools input')) {
    if (!tabBefore) {
      tabBefore = document.querySelector('.side-panel [role=tab][aria-selected=true]')
      scrollBefore = panelList()?.scrollTop ?? 0
    }
    tab.click()
  }
  // The tab of the open scene can be scrolled out of sight.
  findSpot()?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

/** The element to point at. While a search keeps the other list open, it is the tab of the right list. */
function findSpot() {
  const { at, panel } = step.value
  const tab = panel && document.getElementById(`side-tab-${panel}`)
  if (at === '.side-panel' && tab && tab.getAttribute('aria-selected') !== 'true') {
    return tab
  }
  return at ? document.querySelector(at) : null
}

async function restore() {
  if (tabBefore?.isConnected) {
    tabBefore.click()
    await nextTick()
    panelList()?.scrollTo(0, scrollBefore)
  }
  editor.sidePanelOpen = sidePanelWasOpen
}

function measure() {
  const { side } = step.value
  const box = findSpot()?.getBoundingClientRect()
  const screen = { width: window.innerWidth, height: window.innerHeight }
  const { top, right, bottom, left } = props.insets
  const next = box
    ? { x: box.x - RING_GAP_PX, y: box.y - RING_GAP_PX, width: box.width + 2 * RING_GAP_PX, height: box.height + 2 * RING_GAP_PX, onMap: false }
    : { x: left, y: top, width: screen.width - left - right, height: screen.height - top - bottom, onMap: true }
  const place = placeCard(next, { width: card.value!.offsetWidth, height: card.value!.offsetHeight }, screen, box ? side : 'over')
  if (JSON.stringify([next, place]) !== JSON.stringify([spot.value, cardPlace.value])) {
    spot.value = next
    cardPlace.value = place
  }
}

// Measured every frame while the guide is open, so it also follows panels that slide or change.
let frame = 0
function follow() {
  measure()
  frame = requestAnimationFrame(follow)
}

async function go(change: 1 | -1) {
  const target = index.value + change
  if (target === GUIDE_STEPS.length) {
    dialog.value?.close()
  }
  else if (target >= 0) {
    index.value = target
    moves.value = true
    await prepare()
    // The back button is gone on the first step.
    if (!dialog.value?.contains(document.activeElement)) {
      nextButton.value?.$el.focus()
    }
  }
}

function onClose() {
  rememberGuide()
  emit('close')
}

onMounted(() => {
  // The browser keeps the focus inside, closes on Escape and returns the focus afterwards.
  dialog.value!.showModal()
  nextButton.value?.$el.focus()
  prepare()
  frame = requestAnimationFrame(follow)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  restore()
})
</script>

<template>
  <!-- A pinch would zoom the page instead of the map. -->
  <dialog
    ref="dialog"
    class="guide"
    :class="{ moves }"
    :aria-labelledby="titleId"
    :aria-describedby="textId"
    @close="onClose"
    @dragover.prevent
    @drop.prevent
    @keydown.left.exact.prevent="go(-1)"
    @keydown.right.exact.prevent="go(1)"
    @wheel.ctrl.prevent
  >
    <div
      v-if="spot"
      class="spot"
      :class="{ ring: !spot.onMap }"
      :style="{ left: `${spot.x}px`, top: `${spot.y}px`, width: `${spot.width}px`, height: `${spot.height}px` }"
    />
    <section
      ref="card"
      class="card"
      :style="cardPlace && { transform: `translate(${cardPlace.x}px, ${cardPlace.y}px)` }"
    >
      <header class="head">
        <p class="section-title">
          {{ t('guide.title') }}
        </p>
        <span class="progress">{{ t('guide.progress', { step: index + 1, count: GUIDE_STEPS.length }) }}</span>
        <UiIconButton icon="close" :label="t('guide.end')" size="sm" tooltip="none" @click="dialog?.close()" />
      </header>
      <GuidePicture :key="step.id" :step="step.id" />
      <div class="words" aria-live="polite" aria-atomic="true">
        <h2 :id="titleId" class="title">
          {{ t(`guide.steps.${step.id}.title`) }}
        </h2>
        <p :id="textId" class="text">
          {{ t(`guide.steps.${step.id}.text`) }}
        </p>
      </div>
      <footer class="buttons">
        <UiButton v-if="index" variant="ghost" @click="go(-1)">
          {{ t('guide.back') }}
        </UiButton>
        <UiButton ref="nextButton" variant="primary" @click="go(1)">
          {{ isLast ? t('guide.done') : t('guide.next') }}
        </UiButton>
      </footer>
    </section>
  </dialog>
</template>

<style scoped>
.guide {
  position: fixed;
  inset: 0;
  width: 100%;
  max-width: none;
  height: 100%;
  max-height: none;
  margin: 0;
  padding: 0;
  overflow: hidden;
  border: 0;
  background: none;
  color: var(--color-text);
}

.guide::backdrop {
  background: none;
}

/* Its shadow darkens everything around it. */
.spot {
  position: absolute;
  border-radius: var(--radius-lg);
  box-shadow: 0 0 0 200vmax rgb(8 6 5 / 0.5);
}

.ring::after {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: 0 0 0 1px var(--saffron-400), var(--glow-primary);
  content: '';
}

.card {
  position: absolute;
  top: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  width: min(340px, calc(100vw - 24px));
  max-height: calc(100vh - 24px);
  padding: var(--space-3) var(--space-4) var(--space-4);
  overflow-y: auto;
  border: 1px solid #000;
  border-radius: var(--radius-lg);
  background: var(--glass-strong);
  box-shadow: var(--shadow-float), inset 0 0 0 1px var(--glass-edge);
}

.moves .spot {
  transition: left 0.16s ease-out, top 0.16s ease-out, width 0.16s ease-out, height 0.16s ease-out;
}

.moves .card {
  transition: transform 0.16s ease-out;
}

.head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-right: -6px;
}

.section-title {
  flex: 1;
}

.progress {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  font-variant-numeric: tabular-nums;
}

.words {
  display: grid;
  gap: 6px;
  /* Room for three lines, so the card keeps its height from step to step. */
  min-height: 86px;
  align-content: start;
}

.title {
  font-size: var(--text-lg);
}

.text {
  color: var(--color-text-secondary);
  text-wrap: pretty;
}

.buttons {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}
</style>
