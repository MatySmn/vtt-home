import type { CampaignSummary, Point, Rect, Size } from './types'

export interface GuideStep {
  id: 'scenes' | 'move' | 'grid' | 'tokens' | 'display' | 'show' | 'playerView' | 'ping'
  /** The element the step is about. Without one, or while it is missing, it is about the map. */
  at?: string
  /** The panel in the side bar that has to be open. */
  panel?: 'scenes' | 'tokens'
  /** Where the card stands. In the top bar it goes below, so the names beside stay readable. */
  side: 'beside' | 'below' | 'over'
}

/** What a new game master cannot guess, in the order it is needed: prepare, show, play. */
export const GUIDE_STEPS: GuideStep[] = [
  { id: 'scenes', at: '.side-panel', panel: 'scenes', side: 'beside' },
  { id: 'move', side: 'over' },
  { id: 'grid', at: '#tool-grid', side: 'beside' },
  { id: 'tokens', at: '.side-panel', panel: 'tokens', side: 'beside' },
  { id: 'display', at: '.display-button', side: 'below' },
  // Without an open scene there is no tab, but the list of scenes has the same button.
  { id: 'show', at: '.scene-nav .current .live-button, #side-tab-scenes', panel: 'scenes', side: 'below' },
  { id: 'playerView', at: '#tool-frame', side: 'beside' },
  { id: 'ping', side: 'over' },
]

/** Whoever has a scene already found their way around, also in a new browser. */
export function isNewcomer(campaigns: Pick<CampaignSummary, 'sceneCount'>[]): boolean {
  return campaigns.every(campaign => !campaign.sceneCount)
}

const GAP_PX = 14
const MARGIN_PX = 12

/** Places the card next to or below its target, whichever has room, and always inside the window. */
export function placeCard(target: Rect, card: Size, screen: Size, side: GuideStep['side']): Point {
  const left = target.x - GAP_PX - card.width
  const right = target.x + target.width + GAP_PX
  const below = target.y + target.height + GAP_PX
  const centered = target.x + (target.width - card.width) / 2
  const fitsRight = right + card.width + MARGIN_PX <= screen.width
  const fitsBeside = fitsRight || left >= MARGIN_PX
  const fitsBelow = below + card.height + MARGIN_PX <= screen.height
  let place: Point
  if (side === 'over') {
    place = { x: centered, y: target.y + (target.height - card.height) / 2 }
  }
  else if (fitsBeside && (side === 'beside' || !fitsBelow)) {
    place = { x: fitsRight ? right : left, y: target.y }
  }
  else {
    place = { x: centered, y: below }
  }
  const inside = (value: number, size: number, available: number) => Math.round(Math.max(MARGIN_PX, Math.min(value, available - size - MARGIN_PX)))
  return { x: inside(place.x, card.width, screen.width), y: inside(place.y, card.height, screen.height) }
}
