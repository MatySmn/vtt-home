<script setup lang="ts">
import { fileUrl } from '~/lib/api'
import type { TokenImage } from '~/lib/types'
import { renameTokenImage, setPlayer } from './tokens'

// What every token placed from this one in the list has already. Plugins add their own lines.
const props = defineProps<{ image: TokenImage | null, campaignId: string }>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const { tokenSettings } = usePlugins()
const formId = useId()

const name = ref('')
watch([() => props.image?.id, () => props.image?.name], () => (name.value = props.image?.name ?? ''), { immediate: true })

function saveName() {
  const { image } = props
  const trimmed = name.value.trim()
  if (image && trimmed && trimmed !== image.name) {
    void renameTokenImage(props.campaignId, image, trimmed)
  }
  name.value = trimmed || (image?.name ?? '')
}

const isPlayer = computed({
  get: () => props.image?.isPlayer ?? false,
  set: (value: boolean) => props.image && void setPlayer(props.campaignId, props.image.id, value),
})
</script>

<template>
  <UiDialog :open="Boolean(image)" :title="t('tokens.settingsTitle')" @close="emit('close')">
    <form v-if="image" :id="formId" class="form" @submit.prevent="emit('close')">
      <div class="head">
        <img :src="fileUrl(campaignId, image.id)" alt="" class="portrait">
        <UiTextField v-model="name" :label="t('common.name')" autocomplete="off" class="name" @change="saveName" />
      </div>
      <div class="lines">
        <UiSwitch v-model="isPlayer" :label="t('tokens.player')" />
        <component :is="setting.component" v-for="setting in tokenSettings" :key="setting.id" :image="image" />
      </div>
    </form>
    <template #actions>
      <UiButton variant="primary" type="submit" :form="formId">
        {{ t('common.done') }}
      </UiButton>
    </template>
  </UiDialog>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.head {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.portrait {
  width: 72px;
  height: 72px;
  flex: none;
  border: 1px solid #000;
  border-radius: 50%;
  background: var(--inset);
  box-shadow: 0 0 0 1px var(--color-border-strong);
  object-fit: cover;
}

.name {
  flex: 1;
}

.lines {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding-top: var(--space-3);
  border-top: 1px solid var(--glass-edge);
}
</style>
