<script setup lang="ts">
import { api, fileUrl } from '~/lib/api'
import { deleteCampaign, draggingFiles, uploadCover } from '~/lib/campaigns'
import { relativeTime } from '~/lib/relative-time'
import type { Campaign, CampaignSummary } from '~/lib/types'

const { t, locale } = useI18n()
const auth = useAuth()
const toasts = useToastsStore()
const dialogs = useDialogs()

const campaigns = ref<CampaignSummary[] | null>(null)
const dropTarget = ref<string | null>(null)
const uploading = ref<string | null>(null)

const hero = computed(() => campaigns.value?.[0] ?? null)
const others = computed(() => campaigns.value?.slice(1) ?? [])

async function load() {
  try {
    campaigns.value = await api.get<CampaignSummary[]>('/api/campaigns')
  }
  catch (error) {
    toasts.error(error)
  }
}

function lastPlayed(campaign: CampaignSummary): string {
  return campaign.openedAt ? relativeTime(new Date(campaign.openedAt), new Date(), locale.value) : t('campaigns.neverPlayed')
}

async function createCampaign() {
  const name = await dialogs.prompt({ title: t('campaigns.newTitle'), confirmLabel: t('campaigns.create') })
  if (!name) {
    return
  }
  try {
    const campaign = await api.post<Campaign>('/api/campaigns', { name })
    await navigateTo(`/campaigns/${campaign.id}`)
  }
  catch (error) {
    toasts.error(error)
  }
}

async function remove(campaign: CampaignSummary) {
  const confirmed = await dialogs.confirm({
    title: t('campaigns.deleteTitle'),
    message: t('campaigns.deleteMessage', { name: campaign.name }),
    confirmLabel: t('common.delete'),
    danger: true,
  })
  if (!confirmed) {
    return
  }
  try {
    await deleteCampaign(campaign.id)
    await load()
  }
  catch (error) {
    toasts.error(error)
  }
}

function menuItems(campaign: CampaignSummary) {
  return [
    { label: t('settings.title'), icon: 'settings' as const, select: () => navigateTo(`/campaigns/${campaign.id}/settings`) },
    { label: t('common.delete'), icon: 'trash' as const, danger: true, select: () => remove(campaign) },
  ]
}

function onDragOver(event: DragEvent, campaign: CampaignSummary) {
  if (draggingFiles(event)) {
    event.preventDefault()
    dropTarget.value = campaign.id
  }
}

/** Dropping an image on a campaign makes it the cover. */
async function onDrop(event: DragEvent, campaign: CampaignSummary) {
  dropTarget.value = null
  const file = event.dataTransfer?.files[0]
  if (!file) {
    return
  }
  uploading.value = campaign.id
  try {
    await uploadCover(campaign.id, file)
    await load()
  }
  catch (error) {
    toasts.error(error)
  }
  finally {
    uploading.value = null
  }
}

useHead({ title: () => `${t('campaigns.title')} · vtt-home` })
onMounted(load)
</script>

<template>
  <div class="page">
    <div class="backdrop" aria-hidden="true">
      <img v-if="hero?.coverImageId" :src="fileUrl(hero.id, hero.coverImageId)" alt="">
    </div>

    <div class="content">
      <header class="header">
        <div class="brand">
          <BrandMark :size="52" class="logo" />
          <div>
            <p class="wordmark">
              vtt-home
            </p>
            <p class="tagline">
              {{ t('app.tagline') }}
            </p>
          </div>
        </div>
        <div class="header-actions">
          <UiButton to="/wiki" variant="ghost" icon="book">
            {{ t('wiki.title') }}
          </UiButton>
          <LanguageSwitch />
          <UiIconButton v-if="auth.status.value?.required" icon="logOut" :label="t('auth.signOut')" @click="auth.logout()" />
          <UiButton v-if="campaigns?.length" variant="primary" icon="plus" @click="createCampaign">
            {{ t('campaigns.new') }}
          </UiButton>
        </div>
      </header>

      <main>
        <h1 class="visually-hidden">
          {{ t('campaigns.title') }}
        </h1>

        <section v-if="campaigns?.length === 0" class="welcome float">
          <BrandMark :size="80" class="logo" />
          <h2>{{ t('campaigns.emptyTitle') }}</h2>
          <p>{{ t('campaigns.emptyText') }}</p>
          <UiButton variant="primary" size="lg" icon="plus" @click="createCampaign">
            {{ t('campaigns.new') }}
          </UiButton>
        </section>

        <section v-if="hero" class="hero float" :aria-label="t('campaigns.lastPlayed')">
          <CampaignCover
            :campaign-id="hero.id"
            :cover-image-id="hero.coverImageId"
            class="hero-art"
            :class="{ dropping: dropTarget === hero.id }"
            @dragover="onDragOver($event, hero)"
            @dragleave="dropTarget = null"
            @drop.prevent="onDrop($event, hero)"
          >
            <NuxtLink :to="`/campaigns/${hero.id}`" class="art-link" :aria-label="hero.name" tabindex="-1" />
            <div v-if="dropTarget === hero.id || uploading === hero.id" class="drop-hint">
              <UiIcon icon="image" />
              {{ uploading === hero.id ? t('campaigns.uploadingCover') : t('campaigns.dropCover') }}
            </div>
          </CampaignCover>
          <div class="hero-body">
            <p class="eyebrow">
              {{ t('campaigns.lastPlayed') }} · {{ lastPlayed(hero) }}
            </p>
            <h2 class="hero-title">
              {{ hero.name }}
            </h2>
            <p class="facts">
              <UiIcon icon="map" :size="16" />
              {{ t('campaigns.sceneCount', hero.sceneCount) }}
            </p>
            <div class="hero-actions">
              <UiButton :to="`/campaigns/${hero.id}`" variant="primary" size="lg" icon="play">
                {{ t('campaigns.continue') }}
              </UiButton>
              <NuxtLink :to="`/campaigns/${hero.id}/settings`" class="settings-link">
                <UiIcon icon="settings" :size="17" />
                {{ t('settings.title') }}
              </NuxtLink>
            </div>
          </div>
        </section>

        <section v-if="others.length" class="others">
          <h2 class="section-title">
            {{ t('campaigns.more') }}
          </h2>
          <ul class="grid">
            <li
              v-for="campaign in others"
              :key="campaign.id"
              class="card float"
              :class="{ dropping: dropTarget === campaign.id }"
              @dragover="onDragOver($event, campaign)"
              @dragleave="dropTarget = null"
              @drop.prevent="onDrop($event, campaign)"
            >
              <NuxtLink :to="`/campaigns/${campaign.id}`" class="card-link">
                <CampaignCover :campaign-id="campaign.id" :cover-image-id="campaign.coverImageId" class="card-art">
                  <div v-if="dropTarget === campaign.id || uploading === campaign.id" class="drop-hint">
                    <UiIcon icon="image" />
                    {{ uploading === campaign.id ? t('campaigns.uploadingCover') : t('campaigns.dropCover') }}
                  </div>
                </CampaignCover>
                <span class="card-name">{{ campaign.name }}</span>
                <span class="card-meta">{{ t('campaigns.sceneCount', campaign.sceneCount) }} · {{ lastPlayed(campaign) }}</span>
              </NuxtLink>
              <div class="card-menu">
                <UiMenu :items="menuItems(campaign)" :label="t('common.moreActions')" />
              </div>
            </li>
          </ul>
        </section>
      </main>
    </div>
  </div>
</template>

<style scoped>
.page {
  position: relative;
  min-height: 100%;
  overflow: hidden;
}

/* The cover of the last played campaign, blurred into the background. */
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}

.backdrop img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.3;
  filter: blur(40px) saturate(1.2);
  transform: scale(1.15);
}

.backdrop::after {
  content: '';
  position: absolute;
  inset: 0;
  background:
    radial-gradient(ellipse 80% 60% at 50% -15%, rgb(244 179 36 / 0.14), transparent 60%),
    radial-gradient(ellipse at 50% 50%, transparent 30%, rgb(8 6 5 / 0.88) 100%),
    linear-gradient(rgb(239 224 194 / 0.025) 1px, transparent 1px) 0 0 / 48px 48px,
    linear-gradient(90deg, rgb(239 224 194 / 0.025) 1px, transparent 1px) 0 0 / 48px 48px;
}

.content {
  position: relative;
  z-index: 1;
  max-width: 1180px;
  margin: 0 auto;
  padding: calc(36px + env(safe-area-inset-top)) var(--space-6) 64px;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-8);
}

.brand {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.logo {
  filter: drop-shadow(0 0 16px rgb(244 179 36 / 0.45));
}

.wordmark {
  font-size: 28px;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: 0.01em;
}

.tagline {
  color: var(--color-text-secondary);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.welcome {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  max-width: 460px;
  margin: 10vh auto 0;
  padding: var(--space-8) var(--space-6);
  text-align: center;
}

.welcome p {
  margin-bottom: var(--space-3);
  color: var(--color-text-secondary);
}

/* ---- Last played ---- */

.hero {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  overflow: hidden;
  background: var(--glass-strong);
}

.hero-art {
  min-height: 340px;
}

/* The picture fades into the text side. */
.hero-art::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent 60%, rgb(27 20 16 / 0.97));
  pointer-events: none;
}

.art-link {
  position: absolute;
  inset: 0;
  z-index: 1;
}

.hero-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-8) var(--space-6) var(--space-6);
}

.eyebrow {
  color: var(--color-text-muted);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.hero-title {
  font-size: clamp(26px, 3.4vw, 38px);
  font-weight: 700;
  overflow-wrap: anywhere;
}

.facts {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-text-secondary);
}

.hero-actions {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  margin-top: auto;
  padding-top: var(--space-6);
}

.settings-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--color-text-secondary);
  font-weight: 600;
  text-decoration: none;
}

.settings-link:hover {
  color: var(--color-text);
}

/* ---- Other campaigns ---- */

.others {
  margin-top: var(--space-8);
}

.others .section-title {
  margin-bottom: var(--space-4);
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.card {
  position: relative;
  overflow: hidden;
  transition: translate 0.15s, box-shadow 0.15s;
}

.card:hover {
  translate: 0 -2px;
  box-shadow: var(--shadow-float), var(--glow-hover), inset 0 0 0 1px var(--line-primary);
}

.card-link {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-bottom: var(--space-3);
  color: inherit;
  text-decoration: none;
}

/* Inside the edge, where it is not cut off. */
.card-link:focus-visible {
  outline-offset: -2px;
}

.card-art {
  aspect-ratio: 16 / 10;
  margin-bottom: var(--space-2);
}

.card-name {
  padding: 0 var(--space-3);
  font-weight: 600;
  overflow-wrap: anywhere;
}

.card-meta {
  padding: 0 var(--space-3);
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.card-menu {
  position: absolute;
  top: var(--space-2);
  right: var(--space-2);
  border-radius: var(--radius-md);
  background: rgb(8 6 5 / 0.7);
  opacity: 0;
  transition: opacity 0.12s;
}

.card:hover .card-menu,
.card:focus-within .card-menu {
  opacity: 1;
}

@media (hover: none) {
  .card-menu {
    opacity: 1;
  }
}

/* ---- Cover drop ---- */

.dropping {
  outline: 2px dashed var(--saffron-500);
  outline-offset: -6px;
}

.drop-hint {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  background: rgb(10 6 4 / 0.72);
  font-weight: 600;
  pointer-events: none;
}

@media (max-width: 820px) {
  .hero {
    grid-template-columns: 1fr;
  }

  .hero-art {
    min-height: 0;
    aspect-ratio: 16 / 9;
  }

  .hero-art::after {
    background: linear-gradient(180deg, transparent 60%, rgb(27 20 16 / 0.97));
  }

  .tagline {
    display: none;
  }
}
</style>
