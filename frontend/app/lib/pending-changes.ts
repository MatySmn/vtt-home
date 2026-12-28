import { api } from './api'
import type { LiveEvent, LiveState } from './live-state'
import type { Scene, Token } from './types'

interface Change {
  path: string
  patch: object
  send: () => Promise<unknown>
}

/** The unsaved changes of one scene or token. */
interface Pending {
  collection: 'scenes' | 'tokens'
  /** The entity as the server last confirmed it. */
  confirmed: object
  /** The change on its way to the server, until the server confirms it. */
  sending: Change | null
  waiting: Change[]
}

const pending = new Map<string, Pending>()

/**
 * Changes a scene or token locally at once and saves it. The changes of one
 * entity are sent one after the other, and the view always shows the confirmed
 * state plus the unsaved changes. So neither a late event nor a rejected
 * change can bring back an old value.
 *
 * Sends the patch to the path, unless told otherwise.
 */
export function saveChange<T extends Scene | Token>(collection: Pending['collection'], entity: T, path: string, patch: Partial<T>, send: () => Promise<unknown> = () => api.put(path, patch)): void {
  const existing = pending.get(entity.id)
  const entry = existing ?? { collection, confirmed: { ...useLiveStore().state?.[collection][entity.id] ?? entity }, sending: null, waiting: [] }
  // Only the last value counts, so held arrow keys don't pile up requests.
  if (entry.waiting.at(-1)?.path === path) {
    entry.waiting.pop()
  }
  entry.waiting.push({ path, patch, send })
  show(entity.id, entry)
  if (!existing) {
    pending.set(entity.id, entry)
    void sendAll(entity.id, entry)
  }
}

/** Puts the unsaved changes back on top after an event from the server replaced their entities. */
export function reapplyPending(state: LiveState | null, event: LiveEvent): void {
  if (event.type === 'snapshot') {
    for (const [id, entry] of pending) {
      entry.confirmed = { ...state?.[entry.collection][id] ?? entry.confirmed }
      show(id, entry)
    }
    return
  }
  if (event.type !== 'scene.saved' && event.type !== 'token.saved') {
    return
  }
  const entry = pending.get(event.data.id)
  if (entry) {
    entry.confirmed = { ...event.data }
    if (entry.sending && includes(event.data, entry.sending.patch)) {
      entry.sending = null
    }
    show(event.data.id, entry)
  }
}

async function sendAll(id: string, entry: Pending): Promise<void> {
  for (let change = entry.waiting.shift(); change; change = entry.waiting.shift()) {
    entry.sending = change
    try {
      await change.send()
      // Unless its event arrived first. Then the confirmed state may already be newer.
      if (entry.sending) {
        Object.assign(entry.confirmed, change.patch)
      }
      entry.sending = null
    }
    catch (error) {
      entry.sending = null
      show(id, entry)
      useToastsStore().error(error)
    }
  }
  pending.delete(id)
}

function show(id: string, { collection, confirmed, sending, waiting }: Pending): void {
  const entity = useLiveStore().state?.[collection][id]
  if (entity) {
    Object.assign(entity, confirmed, sending?.patch, ...waiting.map(change => change.patch))
  }
}

/** Whether all values of the patch are part of the data. */
function includes(data: unknown, patch: unknown): boolean {
  if (typeof patch !== 'object' || patch === null || typeof data !== 'object' || data === null) {
    return data === patch
  }
  return Object.entries(patch).every(([key, value]) => includes((data as Record<string, unknown>)[key], value))
}
