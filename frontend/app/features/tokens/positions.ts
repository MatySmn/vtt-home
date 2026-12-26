import { api, campaignPath } from '~/lib/api'
import type { Point } from '~/lib/types'

/** As many tokens as the server places or moves at once. */
export const MAX_TOKENS_AT_ONCE = 100

interface Batch {
  tokens: { id: string, x: number, y: number }[]
  sent: Promise<unknown>
}

let batch: Batch | null = null

export function positionsPath(campaignId: string): string {
  return `${campaignPath(campaignId)}/tokens/positions`
}

/** Saves where a token stands. Tokens that move at the same moment share a request, so they set off together everywhere. */
export function savePosition(campaignId: string, id: string, { x, y }: Point): Promise<unknown> {
  if (!batch || batch.tokens.length === MAX_TOKENS_AT_ONCE) {
    const tokens: Batch['tokens'] = []
    const send = () => {
      batch = null
      return api.put(positionsPath(campaignId), { tokens })
    }
    batch = { tokens, sent: Promise.resolve().then(send) }
  }
  batch.tokens.push({ id, x, y })
  return batch.sent
}
