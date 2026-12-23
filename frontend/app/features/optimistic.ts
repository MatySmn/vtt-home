/**
 * Applies a change locally at once and sends it to the server. If the server
 * rejects it, the change is undone and the error is shown. The server's event
 * confirms the change for everyone else.
 */
export async function optimistic(apply: () => () => void, send: () => Promise<unknown>): Promise<void> {
  const undo = apply()
  try {
    await send()
  }
  catch (error) {
    undo()
    useToastsStore().error(error)
  }
}

/** Sends a change without a local preview. Returns the response, or null and shows the error if it failed. */
export async function attempt<T>(send: () => Promise<T>): Promise<T | null> {
  try {
    return await send()
  }
  catch (error) {
    useToastsStore().error(error)
    return null
  }
}
