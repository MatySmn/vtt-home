<script setup lang="ts">
// One line in the settings of a token: a label, and the control for it. The
// control takes its id from the slot, which connects the two.
defineProps<{ label: string }>()
const id = useId()
</script>

<template>
  <div class="row">
    <label :for="id">{{ label }}</label>
    <slot :id="id" />
  </div>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  min-height: var(--control-height);
}
</style>
