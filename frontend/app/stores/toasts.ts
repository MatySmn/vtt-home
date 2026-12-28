import { defineStore } from 'pinia'
import { ApiError } from '~/lib/api'

export interface Toast {
  id: number
  text: string
  tone: 'info' | 'error'
}

const TOAST_DURATION_MS = 5000

export const useToastsStore = defineStore('toasts', () => {
  const { $i18n } = useNuxtApp()
  const toasts = ref<Toast[]>([])
  let nextId = 1

  function show(text: string, tone: Toast['tone'] = 'info') {
    const id = nextId++
    // When something fails for many tokens at once, saying it once is enough.
    toasts.value = [...toasts.value.filter(toast => toast.text !== text), { id, text, tone }]
    setTimeout(() => dismiss(id), TOAST_DURATION_MS)
  }

  function dismiss(id: number) {
    toasts.value = toasts.value.filter(toast => toast.id !== id)
  }

  /** Shows a failed action in the user's language. */
  function error(error: unknown) {
    if (!(error instanceof ApiError)) {
      console.error(error)
    }
    const code = error instanceof ApiError ? error.code : 'internal'
    show($i18n.t(`errors.${code}`), 'error')
  }

  return { toasts, show, dismiss, error }
})
