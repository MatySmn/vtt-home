import { api, campaignPath } from './api'
import { pluginDataKey } from './live-state'
import type { LiveEvent } from './live-state'
import type { PluginData } from './types'

/** Data on its way to the server. */
interface Saving {
  /** The last state the server is known to have. */
  confirmed: PluginData | undefined
  /** Newer data that goes out next. */
  waiting: PluginData | null
}

const saving = new Map<string, Saving>()

/** With the campaign, because the last one may still be saving when another one is opened. */
const savingKey = (campaignId: string, item: PluginData) => `${campaignId}/${pluginDataKey(item)}`

/**
 * Shows new plugin data at once and saves it. Requests go out one after the
 * other and only the last value counts, so quick clicks neither pile up nor
 * overtake each other.
 */
export function savePluginData(campaignId: string, item: PluginData): void {
  const { state } = useLiveStore()
  if (!state) {
    return
  }
  const key = pluginDataKey(item)
  const running = saving.get(savingKey(campaignId, item))
  const entry = running ?? { confirmed: state.pluginData[key], waiting: null }
  entry.waiting = item
  state.pluginData[key] = item
  if (!running) {
    saving.set(savingKey(campaignId, item), entry)
    void sendAll(campaignId, item, entry)
  }
}

async function sendAll(campaignId: string, first: PluginData, entry: Saving) {
  const key = pluginDataKey(first)
  for (let item = entry.waiting; item; item = entry.waiting) {
    entry.waiting = null
    const owner = item.sceneId ? `${campaignPath(campaignId)}/scenes/${item.sceneId}` : campaignPath(campaignId)
    try {
      await api.put(`${owner}/plugins/${item.pluginId}/data`, item.data)
      entry.confirmed = item
    }
    catch (error) {
      useToastsStore().error(error)
      const { state } = useLiveStore()
      if (!entry.waiting && state?.campaign.id === campaignId) {
        if (entry.confirmed) {
          state.pluginData[key] = entry.confirmed
        }
        else {
          delete state.pluginData[key]
        }
      }
    }
  }
  saving.delete(savingKey(campaignId, first))
}

/** Whether an event only repeats data that is newer here. */
export function isOutdated(event: LiveEvent): boolean {
  const { state } = useLiveStore()
  return event.type === 'pluginData.saved' && !!state && saving.has(savingKey(state.campaign.id, event.data))
}
