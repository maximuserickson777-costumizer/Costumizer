import { describe, expect, it } from 'vitest'
import { eventCountdownLabel, eventReadiness, isUpcomingEvent, splitEvents } from './events'

const now = new Date(2026, 5, 15, 12)

describe('eventCountdownLabel', () => {
  it('future', () => {
    expect(eventCountdownLabel('2026-06-27', null, now)).toBe('in 12 days')
    expect(eventCountdownLabel('2026-06-16', null, now)).toBe('tomorrow')
  })
  it('today', () => expect(eventCountdownLabel('2026-06-15', null, now)).toBe('today! 🎉'))
  it('past', () => {
    expect(eventCountdownLabel('2026-06-12', null, now)).toBe('3 days ago')
    expect(eventCountdownLabel('2026-06-14', '2026-06-14', now)).toBe('yesterday')
  })
  it('multi-day in progress', () => {
    expect(eventCountdownLabel('2026-06-13', '2026-06-16', now)).toBe('happening now! ✨')
    expect(eventCountdownLabel('2026-06-13', '2026-06-15', now)).toBe('happening now! ✨')
  })
  it('multi-day finished counts from end', () => expect(eventCountdownLabel('2026-06-08', '2026-06-12', now)).toBe('3 days ago'))
})

describe('eventReadiness', () => {
  it('counts completed', () => {
    expect(eventReadiness([{ status: 'completed' }, { status: 'planning' }, { status: 'completed' }])).toEqual({ ready: 2, total: 3 })
    expect(eventReadiness([])).toEqual({ ready: 0, total: 0 })
  })
})

describe('upcoming/past', () => {
  it('handles ongoing', () => {
    expect(isUpcomingEvent({ start_date: '2026-06-13', end_date: '2026-06-15' }, now)).toBe(true)
    expect(isUpcomingEvent({ start_date: '2026-06-13', end_date: '2026-06-14' }, now)).toBe(false)
    expect(isUpcomingEvent({ start_date: '2026-06-15', end_date: null }, now)).toBe(true)
    expect(isUpcomingEvent({ start_date: '2026-06-14', end_date: null }, now)).toBe(false)
  })
  it('sorts', () => {
    const e = [
      { start_date: '2026-07-01', end_date: null }, { start_date: '2026-06-20', end_date: null },
      { start_date: '2026-01-01', end_date: null }, { start_date: '2026-03-01', end_date: null },
    ]
    const { upcoming, past } = splitEvents(e, now)
    expect(upcoming.map((x) => x.start_date)).toEqual(['2026-06-20', '2026-07-01'])
    expect(past.map((x) => x.start_date)).toEqual(['2026-03-01', '2026-01-01'])
  })
})
