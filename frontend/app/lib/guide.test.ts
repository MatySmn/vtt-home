import { describe, expect, it } from 'vitest'
import de from '../../i18n/locales/de.json'
import { GUIDE_STEPS, isNewcomer, placeCard } from './guide'

describe('GUIDE_STEPS', () => {
  it('has texts for exactly these steps', () => {
    expect(Object.keys(de.guide.steps).sort()).toEqual(GUIDE_STEPS.map(step => step.id).sort())
  })
})

describe('isNewcomer', () => {
  it('is someone without any scene', () => {
    expect(isNewcomer([])).toBe(true)
    expect(isNewcomer([{ sceneCount: 0 }, { sceneCount: 0 }])).toBe(true)
  })

  it('is nobody who has a scene in any campaign', () => {
    expect(isNewcomer([{ sceneCount: 0 }, { sceneCount: 3 }])).toBe(false)
  })
})

describe('placeCard', () => {
  const card = { width: 340, height: 320 }
  const screen = { width: 1440, height: 900 }

  it('stands on the side with room', () => {
    expect(placeCard({ x: 8, y: 98, width: 40, height: 40 }, card, screen, 'beside')).toEqual({ x: 62, y: 98 })
    expect(placeCard({ x: 1270, y: 56, width: 120, height: 34 }, card, screen, 'beside')).toEqual({ x: 916, y: 56 })
  })

  it('stands below and inside the window', () => {
    expect(placeCard({ x: 1366, y: 9, width: 32, height: 32 }, card, screen, 'below')).toEqual({ x: 1088, y: 55 })
    expect(placeCard({ x: 170, y: 9, width: 28, height: 32 }, card, screen, 'below')).toEqual({ x: 14, y: 55 })
  })

  it('moves below when no side has room', () => {
    expect(placeCard({ x: 8, y: 98, width: 40, height: 40 }, card, { width: 390, height: 800 }, 'beside')).toEqual({ x: 12, y: 152 })
  })

  it('moves beside when there is no room below', () => {
    expect(placeCard({ x: 900, y: 9, width: 32, height: 32 }, card, { width: 1024, height: 360 }, 'below')).toEqual({ x: 546, y: 12 })
  })

  it('stands in the middle of the map', () => {
    expect(placeCard({ x: 56, y: 52, width: 1068, height: 840 }, card, screen, 'over')).toEqual({ x: 420, y: 312 })
  })

  it('keeps its top edge in a window that is too small', () => {
    expect(placeCard({ x: 8, y: 400, width: 40, height: 40 }, card, { width: 800, height: 300 }, 'beside')).toEqual({ x: 62, y: 12 })
  })
})
