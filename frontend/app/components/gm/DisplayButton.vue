<script setup lang="ts">
import { api, campaignPath } from '~/lib/api'
import type { Campaign } from '~/lib/types'
import { attempt } from '~/features/optimistic'
import { setLiveScene } from '~/features/scenes/scenes'

const props = defineProps<{ campaign: Campaign }>()

const { t } = useI18n()
const live = useLiveStore()
const toasts = useToastsStore()
const dialogs = useDialogs()

const open = ref(false)
const root = ref<HTMLElement>()
const linkField = ref<HTMLInputElement>()
const link = computed(() => `${location.origin}/display/${props.campaign.displayKey ?? ''}`)
const liveScene = computed(() => (props.campaign.liveSceneId && live.state?.scenes[props.campaign.liveSceneId]) || null)

async function copyLink() {
  try {
    await navigator.clipboard.writeText(link.value)
    toasts.show(t('display.copied'))
  }
  catch {
    // The clipboard needs HTTPS. Selecting the link lets the user copy it by hand.
    linkField.value?.select()
  }
}

async function resetLink() {
  const confirmed = await dialogs.confirm({
    title: t('display.resetTitle'),
    message: t('display.resetMessage'),
    confirmLabel: t('display.reset'),
    danger: true,
  })
  if (confirmed) {
    await attempt(() => api.post(`${campaignPath(props.campaign.id)}/display-key`))
  }
}

function onOutsidePointer(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node) && !(event.target as Element).closest('dialog')) {
    open.value = false
  }
}

watch(open, (isOpen) => {
  if (isOpen) {
    document.addEventListener('pointerdown', onOutsidePointer, true)
  }
  else {
    document.removeEventListener('pointerdown', onOutsidePointer, true)
  }
})
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutsidePointer, true))
</script>

<template>
  <div ref="root" class="display-button" @keydown.esc="open = false">
    <UiIconButton
      icon="cast"
      :label="t('display.button')"
      tooltip="left"
      :aria-expanded="open"
      aria-haspopup="dialog"
      @click="open = !open"
    >
      <span v-if="live.displays.length" class="count" aria-hidden="true">{{ live.displays.length }}</span>
    </UiIconButton>

    <Transition name="pop">
      <section v-if="open" class="popover float" role="dialog" :aria-label="t('display.title')">
        <h2 class="section-title">
          {{ t('display.title') }}
        </h2>
        <p class="hint">
          {{ t('display.text') }}
        </p>
        <input ref="linkField" class="input link" :value="link" readonly :aria-label="t('display.title')" @focus="linkField?.select()">
        <div class="row">
          <UiButton size="sm" variant="primary" icon="copy" @click="copyLink">
            {{ t('display.copy') }}
          </UiButton>
          <a :href="link" target="_blank" rel="noopener" class="open-link">
            <UiIcon icon="external" :size="16" />{{ t('display.open') }}
          </a>
        </div>
        <p class="status">
          <span class="dot" :class="{ on: live.displays.length }" aria-hidden="true" />
          {{ t('display.connected', live.displays.length) }}
          <span v-for="(display, index) in live.displays" :key="index" class="resolution">{{ display.width }} × {{ display.height }}</span>
        </p>
        <div class="showing">
          <template v-if="liveScene">
            <UiIcon icon="broadcast" :size="15" class="live-icon" />
            <span class="showing-text">{{ t('display.showing', { name: liveScene.name }) }}</span>
            <UiButton size="sm" variant="ghost" @click="setLiveScene(campaign, null)">
              {{ t('scenes.stopShowing') }}
            </UiButton>
          </template>
          <span v-else class="showing-text muted">{{ t('display.nothingShown') }}</span>
        </div>
        <button type="button" class="reset" @click="resetLink">
          {{ t('display.reset') }}
        </button>
      </section>
    </Transition>
  </div>
</template>

<style scoped>
.display-button {
  position: relative;
}

.count {
  position: absolute;
  top: -3px;
  right: -3px;
  display: grid;
  place-items: center;
  min-width: 15px;
  height: 15px;
  padding: 0 4px;
  border: 1px solid #000;
  border-radius: 8px;
  background: var(--color-accent);
  color: var(--espresso-950);
  font-size: 11px;
  font-weight: 700;
}

.popover {
  position: absolute;
  z-index: 30;
  top: calc(100% + 10px);
  right: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  width: 340px;
  padding: var(--space-4);
  /* Opaque, so the side panel underneath does not show through the text. */
  background: var(--glass-strong);
}

.link {
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}

.row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.open-link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  height: 26px;
  padding: 0 var(--space-2);
  border-radius: var(--radius-md);
  color: var(--color-text);
  font-size: var(--text-sm);
  font-weight: 600;
  text-decoration: none;
}

.open-link:hover {
  background: var(--raise-hover);
}

.status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-2);
  padding-top: var(--space-3);
  border-top: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}

.resolution {
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}

.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--color-text-muted);
}

.dot.on {
  background: var(--success);
}

.showing {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 26px;
  font-size: var(--text-sm);
}

.live-icon {
  color: var(--color-accent);
}

.showing-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.muted {
  color: var(--color-text-muted);
}

/* Rare and disruptive, so it stays quiet; the dialog asks before it happens. */
.reset {
  align-self: flex-start;
  padding: 0;
  border: none;
  background: none;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.reset:hover {
  color: var(--color-danger);
}
</style>
