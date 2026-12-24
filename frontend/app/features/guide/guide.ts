import { api } from '~/lib/api'
import { isNewcomer } from '~/lib/guide'
import type { CampaignSummary } from '~/lib/types'

const SEEN_KEY = 'vtt-home.guideSeen'

/** Remembers in this browser that the guide need not start by itself again. */
export function rememberGuide() {
  try {
    localStorage.setItem(SEEN_KEY, 'true')
  }
  catch {
    // Without storage it never starts by itself, see below.
  }
}

/** Whether the guide should start by itself: only for someone who has neither seen it nor made a scene. */
export async function shouldStartGuide(): Promise<boolean> {
  try {
    if (localStorage.getItem(SEEN_KEY)) {
      return false
    }
    if (isNewcomer(await api.get<CampaignSummary[]>('/api/campaigns'))) {
      return true
    }
    rememberGuide()
  }
  catch {
    // Better no guide than one that comes back every time.
  }
  return false
}
