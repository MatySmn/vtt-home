import { describe, expect, it } from 'vitest'
import { relativeTime } from './relative-time'

const now = new Date('2026-11-19T12:00:00Z')

describe('relativeTime', () => {
  it('uses the largest fitting unit', () => {
    expect(relativeTime(new Date('2026-11-17T11:00:00Z'), now, 'en')).toBe('2 days ago')
    expect(relativeTime(new Date('2026-11-19T09:00:00Z'), now, 'de')).toBe('vor 3 Stunden')
  })

  it('says now for the last minute', () => {
    expect(relativeTime(new Date('2026-11-19T11:59:40Z'), now, 'en')).toBe('this minute')
  })
})
