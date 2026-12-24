<script setup lang="ts">
const { t, locale, locales, setLocale } = useI18n()

const options = computed(() => locales.value.map(option => ({
  value: option.code,
  label: option.code.toUpperCase(),
  title: option.name,
})))
const current = computed({
  get: () => locale.value,
  set: code => setLocale(code),
})
</script>

<template>
  <UiSegmented v-model="current" :options="options" :label="t('settings.language')" />
</template>
