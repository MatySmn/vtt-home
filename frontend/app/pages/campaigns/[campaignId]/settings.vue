<script setup lang="ts">
import { deleteCampaign, draggingFiles, removeCover, renameCampaign, saveSettings, uploadCover } from '~/lib/campaigns'
import type { Plugin, SettingDefinition } from '~/plugin-api/types'
import { withPluginSettings } from '~/plugin-api/host'
import { attempt, optimistic } from '~/features/optimistic'

const { t } = useI18n()
const route = useRoute()
const live = useLiveStore()
const dialogs = useDialogs()
const { host, enabled, setting } = usePlugins()

const campaignId = route.params.campaignId as string
const campaign = computed(() => live.state?.campaign ?? null)
const name = ref('')
const choosingCover = ref(false)
const coverDrop = ref(false)
const coverBusy = ref(false)

const SECTIONS = ['general', 'board', 'plugins', 'danger'] as const
const corePlugins = computed(() => host.plugins.filter(entry => entry.core && entry.plugin.settings?.length).map(entry => entry.plugin))
const optionalPlugins = computed(() => host.plugins.filter(entry => !entry.core).map(entry => entry.plugin))

const disconnect = live.connect(`/api/campaigns/${campaignId}/live`)
onBeforeUnmount(disconnect)
watch(() => campaign.value?.name, value => (name.value = value ?? ''), { immediate: true })
watch(() => live.status, (status) => {
  if (status === 'unauthorized') {
    navigateTo({ path: '/login', query: { redirect: route.fullPath } })
  }
})

async function saveName() {
  const value = name.value.trim()
  if (!campaign.value || !value || value === campaign.value.name) {
    name.value = campaign.value?.name ?? ''
    return
  }
  await attempt(() => renameCampaign(campaignId, value))
}

function changeSettings(pluginId: string, change: { enabled?: boolean, values?: Record<string, unknown> }) {
  const current = campaign.value
  if (!current) {
    return
  }
  const settings = withPluginSettings(current.settings, pluginId, change)
  optimistic(
    () => {
      const previous = current.settings
      current.settings = settings
      return () => (current.settings = previous)
    },
    () => saveSettings(current, settings),
  )
}

function toggle(plugin: Plugin, definition: SettingDefinition, value: boolean) {
  changeSettings(plugin.id, { values: { [definition.key]: value } })
}

async function setCover(file: File | undefined) {
  if (!file) {
    return
  }
  coverBusy.value = true
  await attempt(() => uploadCover(campaignId, file))
  coverBusy.value = false
}

function onCoverDragOver(event: DragEvent) {
  if (draggingFiles(event)) {
    event.preventDefault()
    coverDrop.value = true
  }
}

function onCoverDrop(event: DragEvent) {
  coverDrop.value = false
  void setCover(event.dataTransfer?.files[0])
}

async function remove() {
  const confirmed = await dialogs.confirm({
    title: t('campaigns.deleteTitle'),
    message: t('campaigns.deleteMessage', { name: campaign.value?.name ?? '' }),
    confirmLabel: t('common.delete'),
    danger: true,
  })
  if (confirmed && await attempt(() => deleteCampaign(campaignId)) !== null) {
    await navigateTo('/')
  }
}

useHead({ title: () => [t('settings.title'), campaign.value?.name, 'vtt-home'].filter(Boolean).join(' · ') })
</script>

<template>
  <div class="page">
    <header class="header">
      <UiButton :to="`/campaigns/${campaignId}`" variant="ghost" icon="arrowLeft">
        {{ t('settings.backToCampaign') }}
      </UiButton>
      <div class="title">
        <h1>{{ t('settings.title') }}</h1>
        <p v-if="campaign" class="subtitle">
          {{ campaign.name }}
        </p>
      </div>
      <LanguageSwitch />
    </header>

    <div v-if="live.status === 'notFound' || live.campaignDeleted" class="missing">
      <UiEmptyState icon="warning" :title="t('campaigns.notFound')">
        <UiButton to="/" icon="arrowLeft">
          {{ t('campaigns.all') }}
        </UiButton>
      </UiEmptyState>
    </div>

    <div v-else-if="campaign" class="layout">
      <nav class="nav" :aria-label="t('settings.title')">
        <a v-for="section in SECTIONS" :key="section" :href="`#${section}`" class="nav-link">
          {{ t(`settings.sections.${section}`) }}
        </a>
        <NuxtLink to="/wiki" class="nav-link wiki-link">
          <UiIcon icon="book" :size="16" />
          {{ t('wiki.title') }}
        </NuxtLink>
      </nav>

      <main class="sections">
        <section id="general" class="section float">
          <h2 class="section-title">
            {{ t('settings.sections.general') }}
          </h2>
          <form class="row" @submit.prevent="saveName">
            <UiTextField v-model="name" :label="t('common.name')" autocomplete="off" @focusout="saveName" />
          </form>
          <div class="cover-row">
            <CampaignCover
              :campaign-id="campaign.id"
              :cover-image-id="campaign.coverImageId"
              class="cover"
              :class="{ dropping: coverDrop }"
              @dragover="onCoverDragOver"
              @dragleave="coverDrop = false"
              @drop.prevent="onCoverDrop"
            >
              <div v-if="coverDrop || coverBusy" class="drop-hint">
                <UiIcon icon="image" />
                {{ coverBusy ? t('campaigns.uploadingCover') : t('campaigns.dropCover') }}
              </div>
            </CampaignCover>
            <div class="cover-text">
              <p class="label">
                {{ t('settings.cover') }}
              </p>
              <p class="hint">
                {{ t('settings.coverHint') }}
              </p>
              <div class="buttons">
                <UiButton icon="image" @click="choosingCover = true">
                  {{ campaign.coverImageId ? t('settings.changeCover') : t('settings.chooseCover') }}
                </UiButton>
                <UiButton v-if="campaign.coverImageId" variant="ghost" icon="trash" @click="attempt(() => removeCover(campaignId))">
                  {{ t('settings.removeCover') }}
                </UiButton>
              </div>
              <ImageDialog
                v-model:open="choosingCover"
                :title="t('settings.cover')"
                :add-url="(url, signal) => uploadCover(campaignId, url, signal)"
                @files="files => setCover(files[0])"
              />
            </div>
          </div>
        </section>

        <section id="board" class="section float">
          <h2 class="section-title">
            {{ t('settings.sections.board') }}
          </h2>
          <div v-for="plugin in corePlugins" :key="plugin.id" class="group">
            <UiSwitch
              v-for="definition in plugin.settings"
              :key="definition.key"
              :model-value="setting(plugin.id, definition.key) as boolean"
              :label="t(definition.label)"
              :description="definition.description && t(definition.description)"
              @update:model-value="toggle(plugin, definition, $event)"
            />
          </div>
        </section>

        <section id="plugins" class="section float">
          <h2 class="section-title">
            {{ t('settings.sections.plugins') }}
          </h2>
          <div v-if="!optionalPlugins.length" class="plugins-empty">
            <UiIcon icon="layers" :size="28" />
            <div>
              <p class="label">
                {{ t('settings.noPluginsTitle') }}
              </p>
              <p class="hint">
                {{ t('settings.noPluginsText') }}
              </p>
            </div>
          </div>
          <div v-for="plugin in optionalPlugins" :key="plugin.id" class="plugin">
            <UiSwitch
              :model-value="enabled(plugin.id)"
              :label="t(plugin.name)"
              :description="plugin.description && t(plugin.description)"
              @update:model-value="changeSettings(plugin.id, { enabled: $event })"
            />
            <div v-if="enabled(plugin.id) && plugin.settings?.length" class="plugin-settings">
              <UiSwitch
                v-for="definition in plugin.settings"
                :key="definition.key"
                :model-value="setting(plugin.id, definition.key) as boolean"
                :label="t(definition.label)"
                :description="definition.description && t(definition.description)"
                @update:model-value="toggle(plugin, definition, $event)"
              />
            </div>
          </div>
        </section>

        <section id="danger" class="section float danger">
          <h2 class="section-title">
            {{ t('settings.sections.danger') }}
          </h2>
          <div class="danger-row">
            <div>
              <p class="label">
                {{ t('settings.deleteCampaign') }}
              </p>
              <p class="hint">
                {{ t('settings.deleteCampaignHint') }}
              </p>
            </div>
            <UiButton variant="danger" icon="trash" @click="remove">
              {{ t('settings.deleteCampaign') }}
            </UiButton>
          </div>
        </section>
      </main>
    </div>
  </div>
</template>

<style scoped>
.page {
  min-height: 100%;
  background:
    radial-gradient(ellipse 70% 50% at 50% -20%, rgb(244 179 36 / 0.1), transparent 60%),
    var(--color-bg);
}

.header {
  position: sticky;
  top: 0;
  z-index: 5;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-3) var(--space-6);
  border-bottom: 1px solid #000;
  background: var(--glass-strong);
  box-shadow: inset 0 -1px 0 var(--glass-edge);
  backdrop-filter: blur(8px);
}

.header > :first-child {
  justify-self: start;
}

.header > :last-child {
  justify-self: end;
}

.title {
  text-align: center;
}

.title h1 {
  font-size: var(--text-lg);
}

.subtitle {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.missing {
  display: grid;
  place-items: center;
  min-height: 60vh;
}

.layout {
  display: grid;
  grid-template-columns: 200px minmax(0, 720px);
  justify-content: center;
  gap: var(--space-8);
  padding: var(--space-8) var(--space-6) 96px;
}

.nav {
  position: sticky;
  top: 88px;
  align-self: start;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-link {
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  color: var(--color-text-secondary);
  font-weight: 600;
  text-decoration: none;
}

.nav-link:hover {
  background: var(--raise-hover);
  color: var(--color-text);
}

/* Not a section of this page, so it stands apart. */
.wiki-link {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-6);
}

.sections {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.section {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-6);
  scroll-margin-top: 88px;
}

.label {
  font-weight: 600;
}

.cover-row {
  display: grid;
  grid-template-columns: 280px 1fr;
  gap: var(--space-6);
  align-items: start;
}

.cover {
  aspect-ratio: 16 / 10;
  border: 1px solid #000;
  border-radius: var(--radius-md);
  box-shadow: inset 0 0 0 1px var(--glass-edge);
}

.cover-text {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.buttons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-top: var(--space-2);
}

.dropping {
  outline: 2px dashed var(--saffron-500);
  outline-offset: -6px;
}

.drop-hint {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  background: rgb(10 6 4 / 0.72);
  font-weight: 600;
  pointer-events: none;
}

.group {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.plugins-empty {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-4);
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-md);
  color: var(--color-text-muted);
}

.plugin {
  padding: var(--space-3) 0;
  border-top: 1px solid var(--color-border);
}

.plugin-settings {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-top: var(--space-2);
  padding-left: var(--space-4);
  border-left: 1px solid var(--color-border-strong);
}

.danger {
  box-shadow: var(--shadow-float), inset 0 0 0 1px rgb(255 95 86 / 0.25);
}

.danger-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
}

@media (max-width: 760px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .nav {
    display: none;
  }

  .cover-row {
    grid-template-columns: 1fr;
  }

  .header {
    grid-template-columns: auto 1fr auto;
    padding: var(--space-2) var(--space-4);
  }
}
</style>
