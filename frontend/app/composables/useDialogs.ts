export interface DialogRequest {
  kind: 'confirm' | 'prompt'
  title: string
  message?: string
  confirmLabel: string
  danger?: boolean
  /** Initial value of the text field of a prompt. */
  value?: string
  resolve: (result: string | null) => void
}

/** The open dialog, rendered by DialogHost. */
export const openDialog = shallowRef<DialogRequest | null>(null)

/** Asks the user in a dialog and waits for the answer. */
export function useDialogs() {
  function ask(request: Omit<DialogRequest, 'resolve'>): Promise<string | null> {
    openDialog.value?.resolve(null)
    return new Promise((resolve) => {
      openDialog.value = {
        ...request,
        resolve: (result) => {
          openDialog.value = null
          resolve(result)
        },
      }
    })
  }

  async function confirm(request: Omit<DialogRequest, 'resolve' | 'kind' | 'value'>): Promise<boolean> {
    return (await ask({ ...request, kind: 'confirm' })) !== null
  }

  function prompt(request: Omit<DialogRequest, 'resolve' | 'kind'>): Promise<string | null> {
    return ask({ ...request, kind: 'prompt' })
  }

  return { confirm, prompt }
}
