<script setup lang="ts">
import { tokenOutline } from '~/lib/grid'
import { boundsOf, screenRect } from '~/map/handles'
import { TOKEN_SIZES, deleteToken, renameToken, resizeToken, tokenHudOpen } from './tokens'

// The HUD sits above the token, or below it when the top bar is in the way.
const GAP_PX = 10
const MIN_TOP_PX = 120
// shortcut: half of the HUD's usual width keeps it on screen; measure it if names get much longer.
const HALF_WIDTH_PX = 170

const { t } = useI18n()
const live = useLiveStore()
const editor = useEditorStore()

const token = computed(() => (tokenHudOpen.value && editor.selectedTokenId && live.state?.tokens[editor.selectedTokenId]) || null)
const renaming = ref(false)
watch(() => token.value?.id, () => (renaming.value = false))

// The HUD follows the token while the map pans, zooms and turns.
const cameraMoves = ref(0)
let stopCameraListener: (() => void) | undefined
watch(() => editor.map, (map) => {
  stopCameraListener?.()
  stopCameraListener = map?.onCameraChange(() => cameraMoves.value++)
}, { immediate: true })
onBeforeUnmount(() => stopCameraListener?.())

const placement = computed(() => {
  void cameraMoves.value
  const map = editor.map
  if (!token.value || !map?.scene) {
    return null
  }
  const box = screenRect(map, boundsOf(tokenOutline(token.value, token.value.size, map.scene.grid)))
  const below = box.y - GAP_PX < MIN_TOP_PX
  const center = Math.min(Math.max(box.x + box.width / 2, HALF_WIDTH_PX), map.viewport.width - HALF_WIDTH_PX)
  return {
    below,
    style: { left: `${center}px`, top: `${below ? box.y + box.height + GAP_PX : box.y - GAP_PX}px` },
  }
})

const size = computed({
  get: () => token.value?.size ?? 1,
  set: (value: number) => {
    if (token.value && editor.map) {
      resizeToken(editor.map.campaignId, token.value, value)
    }
  },
})
const sizeOptions = computed(() => TOKEN_SIZES.map(value => ({
  value,
  label: value === 0.5 ? '½' : String(value),
  title: t('tokens.sizeOption', { size: value }),
})))

function saveName(name: string) {
  renaming.value = false
  if (token.value && editor.map) {
    renameToken(editor.map.campaignId, token.value, name)
  }
}

function remove() {
  if (token.value && editor.map) {
    void deleteToken(editor.map.campaignId, token.value)
    editor.selectedTokenId = null
  }
}
</script>

<template>
  <Transition name="pop">
    <section
      v-if="token && placement"
      class="token-hud float"
      :class="{ below: placement.below }"
      :style="placement.style"
      :aria-label="token.name"
      @keydown.esc="editor.selectedTokenId = null"
    >
      <UiInlineRename
        v-if="renaming"
        :value="token.name"
        :label="t('common.name')"
        class="rename"
        @save="saveName"
        @cancel="renaming = false"
      />
      <button v-else type="button" class="name" :title="t('common.rename')" @click="renaming = true">
        <span>{{ token.name }}</span>
        <UiIcon icon="edit" :size="13" class="edit" />
      </button>
      <span class="divider" aria-hidden="true" />
      <UiSegmented v-model="size" :options="sizeOptions" :label="t('tokens.size')" class="sizes" />
      <span class="divider" aria-hidden="true" />
      <UiIconButton icon="trash" :label="t('tokens.removeToken')" size="sm" tooltip="top" class="remove" @click="remove" />
    </section>
  </Transition>
</template>

<style scoped>
.token-hud {
  position: fixed;
  z-index: 15;
  display: flex;
  align-items: center;
  gap: var(--space-1);
  max-width: calc(2 * 170px);
  height: 38px;
  padding: 0 var(--space-1);
  translate: -50% -100%;
  --pop-from: 4px;
}

.below {
  translate: -50% 0;
  --pop-from: -4px;
}

.name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  height: 28px;
  padding: 0 var(--space-2);
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  font-size: var(--text-sm);
  font-weight: 600;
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
  color: var(--color-text-muted);
}

.rename {
  width: 120px;
}

.divider {
  width: 1px;
  height: 20px;
  background: var(--color-border);
}

.sizes {
  border: none;
  box-shadow: none;
  background: none;
}

.sizes :deep(.segment) {
  min-width: 26px;
  height: 26px;
  padding: 0 6px;
}

.remove:hover {
  color: var(--color-danger);
}
</style>
