import { scenesByName } from '~/lib/live-state'
import type { LiveState } from '~/lib/live-state'

/**
 * The scenes the game master has open as tabs, remembered per campaign in this
 * browser. Closing a tab never changes what the players see.
 */
const tabs = ref<string[] | null>(null)
let campaignOfTabs = ''
/** The scene shown last, to return to it from another page such as the settings. */
let lastSceneId = ''

function storageKey(campaignId: string) {
  return `vtt-home.sceneTabs.${campaignId}`
}

/** The open tabs, or null if this browser never opened the campaign. */
export function sceneTabs(campaignId: string) {
  if (campaignOfTabs !== campaignId) {
    campaignOfTabs = campaignId
    try {
      const stored = localStorage.getItem(storageKey(campaignId))
      tabs.value = stored ? JSON.parse(stored) : null
    }
    catch {
      tabs.value = null
    }
  }
  return tabs
}

function save(campaignId: string, ids: string[]) {
  sceneTabs(campaignId).value = ids
  try {
    localStorage.setItem(storageKey(campaignId), JSON.stringify(ids))
  }
  catch {
    // Without storage the tabs last until the page reloads.
  }
}

/** Opens a scene as a tab, next to the others or instead of them. */
export function openTab(campaignId: string, sceneId: string, keepOthers = true) {
  lastSceneId = sceneId
  const ids = (keepOthers && sceneTabs(campaignId).value) || []
  if (!ids.includes(sceneId)) {
    save(campaignId, [...ids, sceneId])
  }
}

/**
 * The scene to show when the URL names none: the open tab shown last, or else the
 * first one. On the first visit in this browser, the live scene or else the first one.
 */
export function sceneToOpen(state: LiveState): string | undefined {
  const open = sceneTabs(state.campaign.id).value?.filter(id => state.scenes[id])
  if (!open) {
    return state.campaign.liveSceneId ?? scenesByName(state)[0]?.id
  }
  return open.includes(lastSceneId) ? lastSceneId : open[0]
}

export function closeTab(campaignId: string, sceneId: string) {
  save(campaignId, (sceneTabs(campaignId).value ?? []).filter(id => id !== sceneId))
}
