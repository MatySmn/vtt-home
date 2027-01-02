<script setup lang="ts">
import { PLUGIN_PAGES } from '~/wiki'

// The plugins of the campaign with their settings, and the way to add another one.
const emit = defineEmits<{
  change: [pluginId: string, change: { enabled?: boolean, values?: Record<string, unknown> }]
}>()

const { t } = useI18n()
const { optionalPlugins, enabled, setting } = usePlugins()

const added = computed(() => optionalPlugins.value.filter(plugin => enabled(plugin.id)))
const choosing = ref(false)
const openIds = ref(new Set<string>())
/** Lights up, so a new plugin is easy to find among the others. */
const arrivedId = ref('')
const section = ref<HTMLElement>()

function toggle(pluginId: string) {
  if (!openIds.value.delete(pluginId)) {
    openIds.value.add(pluginId)
  }
}

async function add(pluginId: string) {
  emit('change', pluginId, { enabled: true })
  openIds.value.add(pluginId)
  arrivedId.value = pluginId
  await nextTick()
  const row = section.value?.querySelector<HTMLElement>(`[data-plugin="${pluginId}"]`)
  row?.querySelector('button')?.focus({ preventScroll: true })
  row?.scrollIntoView({ block: 'nearest' })
}

function remove(pluginId: string) {
  // The button that was just used disappears. The first one adds a plugin.
  section.value?.querySelector('button')?.focus({ preventScroll: true })
  openIds.value.delete(pluginId)
  emit('change', pluginId, { enabled: false })
}
</script>

<template>
  <section ref="section" class="float">
    <div class="head">
      <h2 class="section-title heading">
        {{ t('settings.sections.plugins') }}
      </h2>
      <UiButton icon="plus" @click="choosing = true">
        {{ t('catalog.add') }}
      </UiButton>
    </div>
    <p v-if="!added.length" class="empty">
      {{ t('catalog.empty') }}
    </p>
    <ul v-else class="list">
      <li
        v-for="plugin in added"
        :key="plugin.id"
        class="plugin"
        :data-plugin="plugin.id"
        :data-arrived="plugin.id === arrivedId || undefined"
        @animationend.self="arrivedId = ''"
      >
        <h3 class="title">
          <button type="button" class="toggle" :aria-expanded="openIds.has(plugin.id)" :aria-controls="`plugin-${plugin.id}`" @click="toggle(plugin.id)">
            <span class="tile"><UiIcon :icon="plugin.icon" :size="20" /></span>
            <span class="text">
              <span>{{ t(plugin.name) }}</span>
              <span class="hint">{{ t(plugin.description) }}</span>
            </span>
            <UiIcon icon="chevronDown" :size="16" class="arrow" />
          </button>
        </h3>
        <div v-if="openIds.has(plugin.id)" :id="`plugin-${plugin.id}`" class="body">
          <PluginSetting
            v-for="definition in plugin.settings?.filter(({ under }) => !under || setting(plugin.id, under))"
            :key="definition.key"
            :class="{ under: definition.under }"
            :definition="definition"
            :model-value="setting(plugin.id, definition.key)"
            @update:model-value="emit('change', plugin.id, { values: { [definition.key]: $event } })"
          />
          <div class="foot">
            <UiButton v-if="PLUGIN_PAGES.includes(plugin.id)" :to="`/wiki/${plugin.id}`" target="_blank" variant="ghost" size="sm" icon="book">
              {{ t('wiki.read') }}
            </UiButton>
            <UiButton variant="ghost" size="sm" icon="trash" class="remove" @click="remove(plugin.id)">
              {{ t('catalog.remove') }}
            </UiButton>
          </div>
        </div>
      </li>
    </ul>
    <PluginCatalog v-model:open="choosing" @add="add" />
  </section>
</template>

<style scoped>
.head {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.heading {
  flex: 1;
}

.empty {
  padding: var(--space-4);
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-md);
  color: var(--color-text-muted);
  text-align: center;
}

.list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.plugin,
.plugin[data-arrived] {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--raise);
}

.toggle {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  padding: 10px var(--space-3) 10px 10px;
  border: none;
  border-radius: var(--radius-md);
  background: none;
  font-weight: 600;
  text-align: left;
}

.toggle:hover {
  background: var(--raise);
}

.tile {
  display: grid;
  place-items: center;
  flex: none;
  width: 38px;
  height: 38px;
  border: 1px solid #000;
  border-radius: var(--radius-md);
  background: var(--inset);
  box-shadow: inset 0 0 0 1px var(--glass-edge);
  color: var(--color-text-secondary);
}

.text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.text .hint {
  font-weight: 400;
}

.arrow {
  color: var(--color-text-secondary);
  transition: rotate var(--motion) var(--ease-out);
}

.toggle[aria-expanded='true'] .arrow {
  rotate: 180deg;
}

.body {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4) var(--space-3);
  border-top: 1px solid var(--color-border);
}

/* Belongs to the switch above. */
.under {
  width: auto;
  margin-left: var(--space-4);
}

.foot {
  display: flex;
  gap: var(--space-2);
  margin: var(--space-2) calc(-1 * var(--space-2)) 0;
}

.remove {
  margin-left: auto;
}

.remove:hover:not(:disabled) {
  color: var(--color-danger);
}
</style>
