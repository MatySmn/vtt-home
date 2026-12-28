<script setup lang="ts">
import type { TokenSettingProps } from '~/plugin-api/types'
import { signed } from './combat'
import NumberField from './NumberField.vue'
import { useInitiative } from './useInitiative'

// What every token with this image brings into a fight: its initiative, or its bonus with the D&D rules.
const props = defineProps<TokenSettingProps>()

const { t } = useI18n()
const { dnd, abilityOf, setAbility } = useInitiative()
const ability = computed(() => abilityOf(props.image.id))
const label = computed(() => t(`plugins.initiative.${dnd.value ? 'bonus' : 'name'}`))
</script>

<template>
  <TokenSettingRow v-slot="{ id }" :label="label">
    <NumberField
      v-if="dnd"
      :id="id"
      class="input number"
      :label="label"
      :text="signed(ability.bonus ?? 0)"
      @save="setAbility(image.id, { bonus: $event ?? 0 })"
    />
    <NumberField
      v-else
      :id="id"
      class="input number"
      :label="label"
      :text="String(ability.score ?? '')"
      inputmode="numeric"
      placeholder="–"
      @save="setAbility(image.id, { score: $event ?? undefined })"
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
