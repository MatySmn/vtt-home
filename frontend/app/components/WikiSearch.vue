<script setup lang="ts">
import { isTyping } from '~/lib/typing'
import { searchWiki } from '~/lib/wiki'
import type { WikiHit, WikiPage } from '~/lib/wiki'

const props = defineProps<{ pages: WikiPage[] }>()
const emit = defineEmits<{ open: [hit: WikiHit] }>()

const { t } = useI18n()
const query = ref('')
const open = ref(false)
const active = ref(0)
const root = ref<HTMLElement>()
const input = ref<HTMLInputElement>()
const list = ref<HTMLElement>()

const hits = computed(() => searchWiki(props.pages, query.value))
const showsHits = computed(() => open.value && query.value.trim().length > 1)

const linkOf = (hit: WikiHit) => `/wiki/${hit.page}${hit.anchor && `#${hit.anchor}`}`

watch(query, () => {
  active.value = 0
  open.value = true
  list.value?.scrollTo({ top: 0 })
})

async function move(step: number) {
  open.value = true
  active.value = Math.max(0, Math.min(hits.value.length - 1, active.value + step))
  await nextTick()
  list.value?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
}

function choose(hit: WikiHit) {
  query.value = ''
  input.value?.blur()
  emit('open', hit)
}

async function pick() {
  const hit = showsHits.value && hits.value[active.value]
  if (hit) {
    await navigateTo(linkOf(hit))
    choose(hit)
  }
}

/** The first Escape closes the results, the next one leaves the field. */
function onEscape() {
  if (query.value) {
    query.value = ''
  }
  else {
    input.value?.blur()
  }
}

function onFocusOut(event: FocusEvent) {
  if (!root.value?.contains(event.relatedTarget as Node | null)) {
    open.value = false
  }
}

function onShortcut(event: KeyboardEvent) {
  if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !isTyping(event.target)) {
    event.preventDefault()
    input.value?.focus()
  }
}

onMounted(() => window.addEventListener('keydown', onShortcut))
onBeforeUnmount(() => window.removeEventListener('keydown', onShortcut))
</script>

<template>
  <div ref="root" class="search" role="search" @focusin="open = true" @focusout="onFocusOut">
    <UiIcon icon="search" :size="16" class="icon" />
    <input
      ref="input"
      v-model="query"
      type="search"
      class="input field"
      role="combobox"
      aria-controls="wiki-hits"
      aria-autocomplete="list"
      aria-keyshortcuts="/"
      :aria-expanded="showsHits"
      :aria-activedescendant="showsHits && hits.length ? `wiki-hit-${active}` : undefined"
      :aria-label="t('wiki.search')"
      :placeholder="t('wiki.search')"
      autocomplete="off"
      spellcheck="false"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.enter.prevent="pick"
      @keydown.esc.prevent="onEscape"
    >
    <kbd v-if="!query" class="key" aria-hidden="true">/</kbd>

    <!-- Keeps the focus in the field while clicking or scrolling the results. -->
    <Transition name="pop">
      <div v-if="showsHits" class="results float" @mousedown.prevent>
        <p v-if="!hits.length" class="nothing">
          {{ t('search.nothing', { query: query.trim() }) }}
        </p>
        <div v-show="hits.length" id="wiki-hits" ref="list" class="hits" role="listbox" :aria-label="t('wiki.search')">
          <NuxtLink
            v-for="(hit, index) in hits"
            :id="`wiki-hit-${index}`"
            :key="`${hit.page}#${hit.anchor}`"
            :to="linkOf(hit)"
            class="hit"
            role="option"
            tabindex="-1"
            :aria-selected="index === active"
            @mousemove="active = index"
            @click="choose(hit)"
          >
            <span class="title">
              <span><template v-for="(part, place) in hit.title" :key="place"><mark v-if="part.found">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></span>
              <span v-if="hit.anchor" class="page">{{ hit.pageTitle }}</span>
            </span>
            <span class="excerpt">
              <template v-for="(part, place) in hit.excerpt" :key="place"><mark v-if="part.found">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template>
            </span>
          </NuxtLink>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.search {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
}

.icon {
  position: absolute;
  left: 10px;
  color: var(--color-text-muted);
  pointer-events: none;
}

.field {
  height: 36px;
  padding: 0 10px 0 34px;
  border-radius: var(--radius-md);
}

.field::placeholder {
  color: var(--color-text-muted);
}

.key {
  position: absolute;
  right: 8px;
  width: 20px;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-sm);
  color: var(--color-text-muted);
  font-family: inherit;
  font-size: 12px;
  line-height: 18px;
  text-align: center;
  pointer-events: none;
}

.field:focus ~ .key {
  display: none;
}

.results {
  position: absolute;
  z-index: 10;
  top: calc(100% + var(--space-2));
  right: 0;
  left: 0;
  overflow: hidden;
  background: var(--color-surface);
}

.hits {
  max-height: min(60vh, 480px);
  overflow-y: auto;
  padding: var(--space-1);
}

.hit {
  display: block;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  color: var(--color-text);
  text-decoration: none;
}

.hit[aria-selected='true'] {
  background: var(--tint-primary);
  box-shadow: inset 0 0 0 1px var(--line-primary);
}

.title {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  font-weight: 600;
}

.page {
  flex: none;
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
  font-weight: 400;
}

.excerpt {
  display: -webkit-box;
  overflow: hidden;
  margin-top: 2px;
  color: var(--color-text-secondary);
  font-size: 13px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

mark {
  background: none;
  color: var(--saffron-300);
}

.nothing {
  padding: var(--space-3) var(--space-4);
  color: var(--color-text-secondary);
}

@media (pointer: coarse) {
  .key {
    display: none;
  }
}
</style>
