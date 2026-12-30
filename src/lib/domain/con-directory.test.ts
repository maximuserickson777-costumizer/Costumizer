import { describe, expect, it } from 'vitest'
import { CON_DIRECTORY, estimateNextDates, formatConLocation, resolveConventionDates, searchConDirectory } from './con-directory'

describe('con-directory', () => {
  it('filters by query terms across name, venue, city, and tags', () => {
    const fanExpos = searchConDirectory('fan expo')
    expect(fanExpos.length).toBeGreaterThanOrEqual(10)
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

  it('returns verified 2027 dates and formatted venue locations', () => {
    const sdcc = CON_DIRECTORY.find((c) => c.id === 'sdcc')!
    const now = new Date(2026, 11, 30)
    expect(resolveConventionDates(sdcc, now)).toEqual({
      start_date: '2027-07-22',
      end_date: '2027-07-25',
      confirmed2027: true,
    })
    expect(formatConLocation(sdcc)).toBe('San Diego Convention Center — San Diego, CA')
  })

  it('estimates next upcoming dates cleanly when 2027 dates are TBA', () => {
    const now = new Date(2026, 5, 1) // June 1, 2026
    expect(estimateNextDates(7, 24, 4, now)).toEqual({ start_date: '2026-07-24', end_date: '2026-07-27' })
    expect(estimateNextDates(3, 6, 4, now)).toEqual({ start_date: '2027-03-06', end_date: '2027-03-09' })
  })
})
