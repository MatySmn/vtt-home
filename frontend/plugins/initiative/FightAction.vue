<script setup lang="ts">
import type { TokenActionProps } from '~/plugin-api/types'
import { d20 } from './icons'
import { useInitiative } from './useInitiative'

// Adds the selected tokens to the fight, or takes them out if all take part.
const props = defineProps<TokenActionProps>()

const { t } = useI18n()
const { isMember, setMembers } = useInitiative()
const outside = computed(() => props.tokens.filter(token => !isMember(token)))
</script>

<template>
  <TokenActionButton
    :icon="d20"
    :label="t(`plugins.initiative.${outside.length ? 'add' : 'remove'}`)"
    @click="outside.length ? setMembers(outside, true) : setMembers(tokens, false)"
  />
</template>
