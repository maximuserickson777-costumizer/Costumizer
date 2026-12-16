import type { ConEvent, CosplayStatus } from './types'
import { daysUntil, todayLocal } from './progress'

/** Friendly countdown copy for an event. Dates are YYYY-MM-DD (local calendar days). */
export function eventCountdownLabel(startDate: string, endDate: string | null = null, now: Date = new Date()): string {
  const toStart = daysUntil(startDate, now)
  if (toStart > 0) return toStart === 1 ? 'tomorrow' : `in ${toStart} days`
  if (toStart === 0) return 'today! 🎉'
  const toEnd = endDate ? daysUntil(endDate, now) : toStart
  if (toEnd >= 0) return 'happening now! ✨'
  const ago = -toEnd
  return ago === 1 ? 'yesterday' : `${ago} days ago`
}

/** Upcoming = starts today or later, or a multi-day event that hasn't ended. */
export function isUpcomingEvent(ev: Pick<ConEvent, 'start_date' | 'end_date'>, now: Date = new Date()): boolean {
  const today = todayLocal(now)
  return ev.start_date >= today || (ev.end_date !== null && ev.end_date >= today)
}

export function eventReadiness(cosplays: { status: CosplayStatus }[]): { ready: number; total: number } {
  return { ready: cosplays.filter((c) => c.status === 'completed').length, total: cosplays.length }
}

export function splitEvents<T extends Pick<ConEvent, 'start_date' | 'end_date'>>(events: T[], now: Date = new Date()): { upcoming: T[]; past: T[] } {
  const upcoming = events.filter((e) => isUpcomingEvent(e, now)).sort((a, b) => a.start_date.localeCompare(b.start_date))
  const past = events.filter((e) => !isUpcomingEvent(e, now)).sort((a, b) => b.start_date.localeCompare(a.start_date))
  return { upcoming, past }
}

function fmt(date: string, withYear: boolean): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}) })
}

export function formatEventDates(start: string, end: string | null): string {
  if (!end || end === start) return fmt(start, true)
  return `${fmt(start, false)} – ${fmt(end, true)}`
}
