<script setup lang="ts">
import { ApiError } from '~/lib/api'

const { t } = useI18n()
const route = useRoute()
const auth = useAuth()

const password = ref('')
const error = ref('')
const busy = ref(false)

async function submit() {
  busy.value = true
  error.value = ''
  try {
    await auth.login(password.value)
    const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/') ? route.query.redirect : '/'
    await navigateTo(redirect)
  }
  catch (failure) {
    error.value = t(`errors.${failure instanceof ApiError ? failure.code : 'internal'}`)
  }
  finally {
    busy.value = false
  }
}

useHead({ title: () => `${t('auth.submit')} · vtt-home` })
</script>

<template>
  <main class="page">
    <form class="card" @submit.prevent="submit">
      <BrandMark :size="56" />
      <h1 class="title">
        {{ t('auth.title') }}
      </h1>
      <UiTextField
        v-model="password"
        type="password"
        :label="t('auth.password')"
        autocomplete="current-password"
        :error="error"
      />
      <UiButton type="submit" variant="primary" block :disabled="busy || !password">
        {{ t('auth.submit') }}
      </UiButton>
    </form>
  </main>
</template>

<style scoped>
.page {
  display: grid;
  place-items: center;
  min-height: 100%;
  padding: var(--space-6);
}

.card {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--space-4);
  width: min(360px, 100%);
  padding: var(--space-8) var(--space-6);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}

.card > :first-child {
  align-self: center;
}

.title {
  font-size: var(--text-lg);
  text-align: center;
}
</style>
