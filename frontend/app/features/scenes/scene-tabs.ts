/**
 * The scenes the game master has open as tabs, remembered per campaign in this
 * browser. Closing a tab never changes what the players see.
 */
const tabs = ref<string[] | null>(null)
let campaignOfTabs = ''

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
  const ids = (keepOthers && sceneTabs(campaignId).value) || []
  if (!ids.includes(sceneId)) {
    save(campaignId, [...ids, sceneId])
  }
}

export function closeTab(campaignId: string, sceneId: string) {
  save(campaignId, (sceneTabs(campaignId).value ?? []).filter(id => id !== sceneId))
}
