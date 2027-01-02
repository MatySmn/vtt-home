<script setup lang="ts">
import type { TokenSettingProps } from '~/plugin-api/types'
import { signed } from './combat'
import NumberField from './NumberField.vue'
import { useInitiative } from './useInitiative'

// The initiative bonus of every token with this image, for the D&D rules.
const props = defineProps<TokenSettingProps>()

const { t } = useI18n()
const { dnd, abilityOf, setAbility } = useInitiative()
const ability = computed(() => abilityOf(props.image.id))
const label = computed(() => t('plugins.initiative.bonus'))
</script>

<template>
  <TokenSettingRow v-if="dnd" v-slot="{ id }" :label="label">
    <NumberField
      :id="id"
      class="input number"
      :label="label"
      :text="signed(ability.bonus ?? 0)"
      @save="setAbility(image.id, { bonus: $event ?? 0 })"
    />
  </TokenSettingRow>
</template>

<style scoped>
.number {
  width: 64px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: center;
}
</style>
