<script setup lang="ts">
import { setLiveScene } from '~/features/scenes/scenes'
import { closeTab, sceneTabs } from '~/features/scenes/scene-tabs'
import type { Campaign, Scene } from '~/lib/types'

// The campaign menu and the open scenes as tabs. The scene the players see
// carries a glowing target; clicking the target of another tab shows that scene.
const props = defineProps<{
  campaign: Campaign
  scene: Scene | null
}>()

const { t } = useI18n()
const live = useLiveStore()
const { setting } = usePlugins()

const menuOpen = ref(false)
const menu = ref<HTMLElement>()

const tabList = ref<HTMLElement>()

const tabs = computed(() => {
  const ids = [...(sceneTabs(props.campaign.id).value ?? [])]
  if (props.scene && !ids.includes(props.scene.id)) {
    ids.push(props.scene.id)
  }
  return ids.map(id => live.state?.scenes[id]).filter((scene): scene is Scene => Boolean(scene))
})

function scenePath(sceneId?: string) {
  return `/campaigns/${props.campaign.id}${sceneId ? `/${sceneId}` : ''}`
}

/** The open scene stays in sight, also when the tabs get less room. */
const tabObserver = new ResizeObserver(showCurrentTab)
function showCurrentTab() {
  tabList.value?.querySelector('.current')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
watch(() => props.scene?.id, showCurrentTab, { flush: 'post' })
watch(tabList, (now) => {
  tabObserver.disconnect()
  if (now) {
    tabObserver.observe(now)
  }
})
onBeforeUnmount(() => tabObserver.disconnect())

/** Like a browser: closing the open tab switches to its neighbor. */
function close(scene: Scene) {
  const index = tabs.value.indexOf(scene)
  const rest = tabs.value.filter(tab => tab !== scene)
  closeTab(props.campaign.id, scene.id)
  if (scene.id === props.scene?.id) {
    navigateTo(scenePath(rest[Math.min(index, rest.length - 1)]?.id))
  }
}

function onOutsidePointer(event: PointerEvent) {
  if (!menu.value?.contains(event.target as Node)) {
    menuOpen.value = false
  }
}
watch(menuOpen, (open) => {
  if (open) {
    document.addEventListener('pointerdown', onOutsidePointer, true)
  }
  else {
    document.removeEventListener('pointerdown', onOutsidePointer, true)
  }
})
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutsidePointer, true))
</script>

<template>
  <nav class="scene-nav" :aria-label="t('scenes.panel')">
    <div ref="menu" class="campaign" @keydown.esc="menuOpen = false">
      <button type="button" class="campaign-button press" :aria-expanded="menuOpen" aria-haspopup="menu" @click="menuOpen = !menuOpen">
        <BrandMark :size="18" />
        <span class="campaign-name">{{ campaign.name }}</span>
        <span class="status" :class="live.status" :title="t(`connection.${live.status === 'open' ? 'online' : 'reconnecting'}`)" />
        <UiIcon icon="chevronDown" :size="14" class="dim" />
      </button>
      <Transition name="pop">
        <div v-if="menuOpen" class="menu" role="menu">
          <NuxtLink to="/" class="menu-item" role="menuitem">
            <UiIcon icon="arrowLeft" :size="16" />{{ t('campaigns.all') }}
          </NuxtLink>
          <NuxtLink :to="`/campaigns/${campaign.id}/settings`" class="menu-item" role="menuitem">
            <UiIcon icon="settings" :size="16" />{{ t('settings.title') }}
          </NuxtLink>
          <!-- In a new tab, so the map stays open. -->
          <NuxtLink to="/wiki" target="_blank" class="menu-item" role="menuitem" @click="menuOpen = false">
            <UiIcon icon="book" :size="16" />{{ t('wiki.title') }}
          </NuxtLink>
        </div>
      </Transition>
    </div>

    <ol v-if="setting('core.scenes', 'tabs')" ref="tabList" class="tabs">
      <li
        v-for="tab in tabs"
        :key="tab.id"
        class="tab"
        :class="{ current: tab.id === scene?.id, live: tab.id === campaign.liveSceneId }"
      >
        <button
          type="button"
          class="live-button"
          :disabled="tab.id === campaign.liveSceneId"
          :aria-label="tab.id === campaign.liveSceneId ? t('scenes.liveHint') : t('scenes.showToPlayers')"
          :title="tab.id === campaign.liveSceneId ? t('scenes.liveHint') : t('scenes.showToPlayers')"
          @click="setLiveScene(campaign, tab.id)"
        >
          <UiIcon icon="bullseye" :size="14" />
        </button>
        <NuxtLink :to="scenePath(tab.id)" class="tab-name" :aria-current="tab.id === scene?.id ? 'page' : undefined">
          {{ tab.name }}
        </NuxtLink>
        <button type="button" class="close" :aria-label="t('scenes.closeTab')" :title="t('scenes.closeTab')" @click="close(tab)">
          <UiIcon icon="close" :size="12" />
        </button>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.scene-nav {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
  pointer-events: none;
}

.scene-nav > * {
  pointer-events: auto;
}

.campaign {
  position: relative;
  flex: none;
}

.campaign-button {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  max-width: min(260px, 100%);
  height: 34px;
  padding: 0 10px;
  border: 1px solid #000;
  border-radius: var(--radius-sm);
  background: var(--glass);
  box-shadow: var(--shadow-float), inset 0 0 0 1px var(--glass-edge);
  font-weight: 600;
}

.campaign-button:hover {
  box-shadow: var(--shadow-float), var(--glow-hover), inset 0 0 0 1px var(--line-primary);
}

.campaign-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status {
  width: 7px;
  height: 7px;
  flex: none;
  border-radius: 50%;
  background: var(--warning);
}

.status.open {
  background: var(--success);
}

.dim {
  color: var(--color-text-muted);
}

.menu {
  position: absolute;
  z-index: 30;
  top: calc(100% + 4px);
  left: 0;
  display: grid;
  min-width: 220px;
  padding: 5px;
  border: 1px solid #000;
  border-radius: var(--radius-sm);
  background: var(--glass-strong);
  box-shadow: var(--shadow-float), inset 0 0 0 1px var(--glass-edge);
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 10px;
  border-radius: 3px;
  color: var(--color-text);
  text-decoration: none;
}

.menu-item:hover,
.menu-item:focus-visible {
  background: var(--tint-primary);
}

.tabs {
  display: flex;
  gap: 4px;
  min-width: 0;
  margin: 0;
  padding: 0 0 6px;
  overflow-x: auto;
  list-style: none;
  scrollbar-width: none;
}

.tab {
  position: relative;
  display: flex;
  /* Like in a browser, many tabs get narrower before they have to be scrolled. */
  flex: 0 1 auto;
  align-items: center;
  min-width: 92px;
  max-width: 220px;
  height: 34px;
  border: 1px solid #000;
  border-radius: var(--radius-sm);
  background: var(--glass);
  box-shadow: var(--shadow-float), inset 0 0 0 1px var(--glass-edge);
  color: var(--color-text-secondary);
}

/* Inside the edge, where it is not cut off. */
.tab :focus-visible {
  outline-offset: -2px;
}

/* Saffron: the scene the game master is working on. */
.tab.current {
  flex: none;
  background: var(--glass-strong);
  box-shadow: var(--shadow-float), inset 0 -2px 0 var(--saffron-500), inset 0 0 0 1px var(--line-primary);
  color: var(--color-text);
}

.tab button {
  border: 0;
  background: none;
  color: inherit;
}

.tab-name {
  min-width: 0;
  overflow: hidden;
  padding: 0 4px;
  color: inherit;
  font-weight: 500;
  line-height: 32px;
  text-decoration: none;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.live-button {
  display: grid;
  place-items: center;
  width: 28px;
  height: 100%;
  color: var(--color-text-muted);
  opacity: 0.6;
}

.live-button:hover:not(:disabled) {
  color: var(--color-accent);
  opacity: 1;
}

/* Honey: the scene the players see. */
.tab.live .live-button {
  color: var(--color-accent);
  opacity: 1;
  filter: drop-shadow(0 0 4px rgb(249 210 112 / 0.85));
  cursor: default;
}

.close {
  display: grid;
  place-items: center;
  width: 24px;
  height: 100%;
  color: var(--color-text-muted);
  opacity: 0;
}

.tab:hover .close,
.tab.current .close,
.close:focus-visible {
  opacity: 1;
}

.close:hover {
  color: var(--color-text);
}

/* Appears over the end of the name, so the name has the room until then. */
@media (hover: hover) {
  .tab:not(.current) .tab-name {
    padding-right: 10px;
  }

  .tab:not(.current) .close {
    position: absolute;
    right: 1px;
    height: calc(100% - 2px);
    background: var(--espresso-900);
  }
}

@media (max-width: 600px) {
  .campaign {
    flex: 0 1 auto;
    min-width: 90px;
  }
}

@media (pointer: coarse) {
  .close {
    width: 32px;
    opacity: 1;
  }
}
</style>
