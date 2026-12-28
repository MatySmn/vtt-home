<script setup lang="ts">
import { ApiError } from '~/lib/api'

const CHECK_INTERVAL = 3000

const { t } = useI18n()
const route = useRoute()
const auth = useAuth()

const username = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)
const usernameField = useTemplateRef('usernameField')
const passwordField = useTemplateRef('passwordField')

const noAdmin = computed(() => auth.status.value?.hasAdmin === false)

async function submit() {
  busy.value = true
  error.value = ''
  try {
    await auth.login(username.value, password.value)
    const { redirect } = route.query
    // "//host" and "/\host" would lead to another website.
    await navigateTo(typeof redirect === 'string' && /^\/(?![/\\])/.test(redirect) ? redirect : '/')
  }
  catch (failure) {
    error.value = t(`errors.${failure instanceof ApiError ? failure.code : 'internal'}`)
    passwordField.value?.select()
  }
  finally {
    busy.value = false
  }
}

// Shows the form by itself once the account exists.
let timer: ReturnType<typeof setInterval> | undefined
watch(noAdmin, (waiting) => {
  clearInterval(timer)
  if (waiting) {
    timer = setInterval(() => void checkAgain(), CHECK_INTERVAL)
  }
}, { immediate: true })
onBeforeUnmount(() => clearInterval(timer))

async function checkAgain() {
  const status = await $fetch<typeof auth.status.value>('/api/auth').catch(() => null)
  if (status?.hasAdmin) {
    auth.status.value = status
  }
}

watch(usernameField, field => field?.focus())

useHead({ title: () => `${t('auth.submit')} · vtt-home` })
</script>

<template>
  <main class="page">
    <section v-if="noAdmin" class="card">
      <BrandMark :size="56" />
      <h1 class="title">
        {{ t('auth.noAdmin') }}
      </h1>
      <p class="text">
        {{ t('auth.createAdmin') }}
      </p>
      <code class="command">just admin</code>
    </section>
    <form v-else class="card" autocapitalize="none" spellcheck="false" @submit.prevent="submit">
      <BrandMark :size="56" />
      <h1 class="title">
        {{ t('auth.title') }}
      </h1>
      <UiTextField
        ref="usernameField"
        v-model="username"
        :label="t('auth.username')"
        autocomplete="username"
      />
      <UiTextField
        ref="passwordField"
        v-model="password"
        type="password"
        :label="t('auth.password')"
        autocomplete="current-password"
        :error="error"
      />
      <UiButton type="submit" variant="primary" block :disabled="busy || !username || !password">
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

.text {
  color: var(--color-text-secondary);
  text-align: center;
  text-wrap: balance;
}

.command {
  padding: var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg);
  text-align: center;
  user-select: all;
}
</style>
