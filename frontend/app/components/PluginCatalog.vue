<script setup lang="ts">
import { nameSearch } from '~/lib/search'
import { PLUGIN_PAGES } from '~/wiki'

// All plugins to search and look at. Nothing changes until one is added.
const emit = defineEmits<{ add: [pluginId: string] }>()
const open = defineModel<boolean>('open', { required: true })

const { t } = useI18n()
const { optionalPlugins, enabled } = usePlugins()

const query = ref('')
const selectedId = ref('')
const list = ref<HTMLElement>()

const shown = computed(() => {
  const matches = nameSearch(query.value)
  return optionalPlugins.value.filter(({ name, description, about, extensions = [] }) =>
    matches([name, description, about, ...extensions.flatMap(extension => [extension.name, extension.description])].map(key => t(key)).join(' ')))
})
/** The chosen plugin as long as the search finds it, otherwise the first one found. */
const selected = computed(() => shown.value.find(plugin => plugin.id === selectedId.value) ?? shown.value[0])

watch(open, (isOpen) => {
  if (isOpen) {
    query.value = ''
    selectedId.value = optionalPlugins.value.find(plugin => !enabled(plugin.id))?.id ?? ''
  }
})

async function move(step: number) {
  const index = shown.value.findIndex(plugin => plugin.id === selected.value?.id) + step
  selectedId.value = shown.value[index]?.id ?? selectedId.value
  await nextTick()
  list.value?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
}

/** The first Escape clears the search, the next one closes the window. */
function onEscape(event: KeyboardEvent) {
  if (query.value) {
    event.preventDefault()
    query.value = ''
  }
}

function add(pluginId: string) {
  open.value = false
  emit('add', pluginId)
}
</script>

<template>
  <UiDialog :open="open" :title="t('catalog.add')" wide @close="open = false">
    <div v-if="open" class="catalog">
      <div class="side">
        <div class="search" role="search">
          <UiIcon icon="search" :size="15" class="magnifier" />
          <input
            v-model="query"
            type="search"
            class="input field"
            :aria-label="t('catalog.search')"
            :placeholder="t('catalog.search')"
            autocomplete="off"
            spellcheck="false"
            @keydown.down.prevent="move(1)"
            @keydown.up.prevent="move(-1)"
            @keydown.esc="onEscape"
          >
        </div>
        <ul v-if="shown.length" ref="list" class="list">
          <li v-for="plugin in shown" :key="plugin.id">
            <button type="button" class="entry" :aria-current="plugin.id === selected?.id || undefined" @click="selectedId = plugin.id">
              <UiIcon :icon="plugin.icon" :size="19" />
              <span class="name">{{ t(plugin.name) }}</span>
              <span v-if="enabled(plugin.id)" class="added" :title="t('catalog.added')">
                <UiIcon icon="check" :size="15" />
                <span class="visually-hidden">{{ t('catalog.added') }}</span>
              </span>
            </button>
          </li>
        </ul>
        <p v-else class="nothing">
          {{ t('search.nothing', { query: query.trim() }) }}
        </p>
        <!-- The arrow keys choose a plugin while the focus stays in the search. -->
        <p class="visually-hidden" role="status">
          {{ selected && t(selected.name) }}
        </p>
      </div>
      <article v-if="selected" :key="selected.id" class="detail">
        <img :src="selected.preview" alt="" class="picture">
        <h3 class="title">
          {{ t(selected.name) }}
        </h3>
        <p class="description">
          {{ t(selected.description) }}
        </p>
        <p class="about">
          {{ t(selected.about) }}
        </p>
        <template v-if="selected.extensions">
          <h4 class="section-title extensions">
            {{ t('catalog.extensions') }}
          </h4>
          <p v-for="extension in selected.extensions" :key="extension.name" class="extension">
            <strong>{{ t(extension.name) }}</strong>
            {{ t(extension.description) }}
          </p>
        </template>
      </article>
    </div>
    <template #actions>
      <UiButton v-if="selected && PLUGIN_PAGES.includes(selected.id)" :to="`/wiki/${selected.id}`" target="_blank" variant="ghost" icon="book" class="wiki">
        {{ t('wiki.read') }}
      </UiButton>
      <UiButton variant="ghost" @click="open = false">
        {{ t('common.close') }}
      </UiButton>
      <UiButton v-if="selected" variant="primary" :disabled="enabled(selected.id)" @click="add(selected.id)">
        {{ enabled(selected.id) ? t('catalog.added') : t('catalog.confirm') }}
      </UiButton>
    </template>
  </UiDialog>
</template>

<style scoped>
.catalog {
  display: grid;
  grid-template-columns: 236px minmax(0, 1fr);
  gap: var(--space-6);
  height: min(520px, calc(100vh - 200px));
}

.side {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-height: 0;
  padding-right: var(--space-4);
  border-right: 1px solid var(--color-border);
}

.search {
  position: relative;
  display: flex;
  align-items: center;
}

.magnifier {
  position: absolute;
  left: 9px;
  color: var(--color-text-muted);
  pointer-events: none;
}

.field {
  padding-left: 30px;
}

.field::placeholder {
  color: var(--color-text-muted);
}

.list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

.entry {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  min-height: 40px;
  padding: 0 var(--space-3);
  border: none;
  border-radius: var(--radius-md);
  background: none;
  color: var(--color-text-secondary);
  font-weight: 600;
  text-align: left;
}

.entry:hover {
  background: var(--raise-hover);
  color: var(--color-text);
}

.entry:focus-visible {
  outline-offset: -2px;
}

.entry[aria-current] {
  background: var(--tint-primary);
  box-shadow: inset 0 0 0 1px var(--line-primary);
  color: var(--color-text);
}

.name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.added {
  color: var(--success);
}

.nothing {
  padding: var(--space-2) var(--space-3);
  color: var(--color-text-secondary);
}

.detail {
  min-height: 0;
  overflow-y: auto;
}

.picture {
  display: block;
  width: 100%;
  border: 1px solid #000;
  border-radius: var(--radius-md);
  background: #000;
  box-shadow: 0 0 0 1px var(--glass-edge);
}

.title {
  margin-top: var(--space-4);
  font-size: 20px;
}

.description {
  margin-top: var(--space-1);
}

.about {
  margin-top: var(--space-2);
  color: var(--color-text-secondary);
}

.extensions {
  margin: var(--space-4) 0 var(--space-2);
}

.extension {
  color: var(--color-text-secondary);
}

.extension strong {
  display: block;
  color: var(--color-text);
  font-weight: 600;
}

.wiki {
  margin-right: auto;
  margin-left: calc(-1 * var(--space-3));
}

@media (max-width: 760px) {
  .catalog {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    gap: var(--space-4);
    height: calc(100vh - 234px);
  }

  .side {
    padding: 0;
    border: none;
  }

  .list {
    max-height: 124px;
  }
}
</style>
