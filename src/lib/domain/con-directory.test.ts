import { describe, expect, it } from 'vitest'
import { estimateNextDates, searchConDirectory } from './con-directory'

describe('con-directory', () => {
  it('filters by query terms across name, city, and tags', () => {
    const fanExpos = searchConDirectory('fan expo')
    expect(fanExpos.length).toBeGreaterThanOrEqual(8)
    expect(fanExpos.some((c) => c.id === 'fan-expo-canada')).toBe(true)

    const chicago = searchConDirectory('chicago')
    expect(chicago.some((c) => c.id === 'c2e2')).toBe(true)
    expect(chicago.some((c) => c.id === 'fan-expo-chicago')).toBe(true)
  })

  it('filters by tag', () => {
    const anime = searchConDirectory('', 'Anime')
    expect(anime.length).toBeGreaterThanOrEqual(15)
    expect(anime.every((c) => c.tags.includes('Anime'))).toBe(true)
  })

  it('estimates next upcoming dates cleanly', () => {
    const now = new Date(2026, 5, 1) // June 1, 2026
    expect(estimateNextDates(7, 24, 4, now)).toEqual({ start_date: '2026-07-24', end_date: '2026-07-27' })
    expect(estimateNextDates(3, 6, 4, now)).toEqual({ start_date: '2027-03-06', end_date: '2027-03-09' })
  })
})
