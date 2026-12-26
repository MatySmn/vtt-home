<script setup lang="ts">
import { fileUrl } from '~/lib/api'
import { tokenOutline } from '~/lib/grid'
import type { Token } from '~/lib/types'
import { usableInsets } from '~/map/camera'
import { boundsOf, screenRect } from '~/map/handles'
import TokenNumberField from './TokenNumberField.vue'
import { TOKEN_SIZES, deleteToken, inspected, renameToken, renumberTokens, resizeToken, setPlayer } from './tokens'

// The card stands beside the selection, or beside the token it was opened from if that leaves no room.
const WIDTH_PX = 244
const GAP_PX = 12
const EDGE_PX = 8
const MAX_PORTRAITS = 3

const { t } = useI18n()
const live = useLiveStore()
const editor = useEditorStore()

const card = ref<HTMLElement>()
const anchor = computed(() => live.state?.tokens[inspected.value?.tokenId ?? ''])
const tokens = computed<Token[]>(() => (anchor.value
  ? editor.selectedTokenIds.flatMap(id => live.state?.tokens[id] ?? [])
  : []))
/** The selected token if it is the only one. */
const token = computed(() => (tokens.value.length === 1 ? tokens.value[0]! : null))
const portraits = computed(() => [...new Set(tokens.value.map(item => item.imageId))].slice(0, MAX_PORTRAITS))
const monsters = computed(() => tokens.value.filter(item => !item.isPlayer))
// Only offers what changes something.
const canGroup = computed(() => monsters.value.length > 1
  && monsters.value.some(item => item.member === null || item.number !== monsters.value[0]!.number))
const canSplit = computed(() => monsters.value.some(item => item.member !== null || item.number === null))
const renaming = ref(false)
/** The sizes when the card opened: it stays where it is while they change, so the buttons don't slip away. */
const openedSizes = shallowRef(new Map<string, number>())
watch(inspected, () => {
  renaming.value = false
  openedSizes.value = new Map(tokens.value.map(item => [item.id, item.size]))
})

const keys = /Mac/.test(navigator.platform)
  ? { group: '⌘G', split: '⇧⌘G', remove: '⌫' }
  : { group: t('tokens.groupKeys'), split: t('tokens.numberEachKeys'), remove: t('tokens.removeKey') }

// Opened with a key, the card takes the focus. Escape gives it back to the map.
let opener: Element | null = null
watch(inspected, (now) => {
  if (now) {
    opener = document.activeElement
    if (now.byKey) {
      card.value?.querySelector('button')?.focus()
    }
  }
}, { flush: 'post' })

function close() {
  const focusVisible = inspected.value?.byKey
  inspected.value = null
  if (opener instanceof HTMLElement) {
    // focusVisible is newer than TypeScript's DOM types.
    opener.focus({ preventScroll: true, focusVisible } as FocusOptions)
  }
}

// The card follows its token while the map pans, zooms and turns.
const cameraMoves = ref(0)
let stopCameraListener: (() => void) | undefined
watch(() => editor.map, (map) => {
  stopCameraListener?.()
  stopCameraListener = map?.onCameraChange(() => cameraMoves.value++)
}, { immediate: true })
onBeforeUnmount(() => stopCameraListener?.())

const position = computed(() => {
  void cameraMoves.value
  const map = editor.map
  const grid = map?.scene?.grid
  if (!anchor.value || !tokens.value.length || !map || !grid) {
    return null
  }
  const insets = usableInsets(map.viewport, map.insets)
  const first = insets.left + EDGE_PX
  const last = map.viewport.width - insets.right - EDGE_PX - WIDTH_PX
  const boxOf = (items: Token[]) =>
    screenRect(map, boundsOf(items.flatMap(item => tokenOutline(item, openedSizes.value.get(item.id) ?? item.size, grid))))
  const box = boxOf([anchor.value])
  const places = [boxOf(tokens.value), box].flatMap(({ x, width }) => [x + width + GAP_PX, x - GAP_PX - WIDTH_PX])
  const left = places.find(place => place >= first && place <= last) ?? Math.max(first, Math.min(box.x + box.width + GAP_PX, last))
  return {
    'width': `${WIDTH_PX}px`,
    'left': `${left}px`,
    '--top': `${Math.max(insets.top, box.y)}px`,
  }
})

const size = computed({
  // Tokens of different sizes have none in common, and 0 is no option.
  get: () => (tokens.value.every(item => item.size === tokens.value[0]!.size) ? tokens.value[0]?.size ?? 0 : 0),
  set: (value: number) => tokens.value.forEach(item => resizeToken(campaignId(), item, value)),
})
const sizeOptions = computed(() => TOKEN_SIZES.map(value => ({
  value,
  label: value === 0.5 ? '½' : String(value),
  title: t('tokens.sizeOption', { size: value }),
})))

const isPlayer = computed({
  get: () => token.value?.isPlayer ?? false,
  set: (value: boolean) => {
    if (token.value) {
      void setPlayer(campaignId(), token.value.imageId, value)
    }
  },
})

function campaignId(): string {
  return live.state!.campaign.id
}

function saveName(name: string) {
  renaming.value = false
  if (token.value) {
    renameToken(campaignId(), token.value, name)
  }
}

function renumber(grouped: boolean) {
  void renumberTokens(campaignId(), anchor.value!.sceneId, monsters.value, grouped)
}

function remove() {
  const removed = tokens.value
  close()
  editor.selectedTokenId = null
  removed.forEach(item => void deleteToken(campaignId(), item))
}
</script>

<template>
  <Transition name="pop">
    <section
      v-if="position"
      ref="card"
      class="token-card float"
      :style="position"
      :aria-label="token?.name ?? t('tokens.many', { count: tokens.length })"
      @keydown.esc="close"
    >
      <header class="head">
        <span class="portraits">
          <img v-for="imageId in portraits" :key="imageId" :src="fileUrl(campaignId(), imageId)" alt="" class="portrait">
        </span>
        <span v-if="!token" class="title">{{ t('tokens.many', { count: tokens.length }) }}</span>
        <UiInlineRename v-else-if="renaming" :value="token.name" :label="t('common.name')" @save="saveName" @cancel="renaming = false" />
        <button v-else type="button" class="title name" :title="t('common.rename')" @click="renaming = true">
          <span>{{ token.name }}</span>
          <UiIcon icon="edit" :size="13" class="edit" />
        </button>
      </header>

      <div class="fields">
        <div class="field">
          <span>{{ t('tokens.size') }}</span>
          <UiSegmented v-model="size" :options="sizeOptions" :label="t('tokens.size')" class="sizes" />
        </div>
        <template v-if="token">
          <UiSwitch v-model="isPlayer" :label="t('tokens.player')" />
          <div v-if="!token.isPlayer" class="field">
            <span>{{ t('tokens.number') }}</span>
            <TokenNumberField :token="token" :campaign-id="campaignId()" />
          </div>
        </template>
      </div>

      <div class="actions">
        <template v-if="!token">
          <button v-if="canGroup" type="button" class="action" @click="renumber(true)">
            <UiIcon icon="group" :size="16" />
            {{ t('tokens.group') }}
            <span class="keys" aria-hidden="true">{{ keys.group }}</span>
          </button>
          <button v-if="canSplit" type="button" class="action" @click="renumber(false)">
            <UiIcon icon="numbers" :size="16" />
            {{ t('tokens.numberEach') }}
            <span class="keys" aria-hidden="true">{{ keys.split }}</span>
          </button>
        </template>
        <button type="button" class="action danger" @click="remove">
          <UiIcon icon="trash" :size="16" />
          {{ t('tokens.remove') }}
          <span class="keys" aria-hidden="true">{{ keys.remove }}</span>
        </button>
      </div>
    </section>
  </Transition>
</template>

<style scoped>
.token-card {
  position: fixed;
  z-index: 15;
  top: var(--top);
  /* Moves up as far as needed to end above the lower edge of the screen. */
  translate: 0 min(0px, 100dvh - var(--space-2) - var(--top) - 100%);
}

.head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3) var(--space-2) var(--space-2);
}

.portraits {
  display: flex;
  flex: none;
}

.portrait {
  width: 32px;
  height: 32px;
  border: 1px solid #000;
  border-radius: 50%;
  background: var(--espresso-900);
  box-shadow: 0 0 0 1px var(--color-border-strong);
  object-fit: cover;
}

.portrait + .portrait {
  margin-left: -14px;
}

.title {
  min-width: 0;
  font-size: 15px;
  font-weight: 600;
}

.name {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 6px;
  margin-left: -6px;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  text-align: left;
}

.name span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.name:hover {
  background: var(--raise-hover);
}

.edit {
  flex: none;
  color: var(--color-text-muted);
}

.fields,
.actions {
  border-top: 1px solid var(--glass-edge);
}

.fields {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-2) var(--space-3);
}

.field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: var(--control-height);
}

.sizes :deep(.segment) {
  min-width: 27px;
  height: 24px;
  padding: 0;
}

.actions {
  padding: var(--space-1);
}

.action {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  height: var(--control-height);
  padding: 0 var(--space-2);
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  text-align: left;
}

.action:hover {
  background: var(--raise-hover);
}

.keys {
  margin-left: auto;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.danger {
  color: var(--color-danger);
}
</style>
