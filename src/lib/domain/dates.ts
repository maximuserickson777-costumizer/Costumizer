import { daysUntil, todayLocal } from './progress'
import type { CosplayStatus, EventDeadlineLink } from './types'

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
const DAY_MS = 86_400_000
const HOUR_MS = 3_600_000

/**
 * Resolves a cosplay's effective deadline:
 * - Each linked event contributes the later of `start_date` and `planned_day`.
 * - Among linked events, picks the soonest upcoming (>= today); if all are past, picks the latest.
 * - A manual `deadline` overrides while it is today or in the future (`>= today`).
 * - Once a manual `deadline` has passed (`< today`), falls back to the linked event / chosen day if available.
 */
export function effectiveDeadline(
  manualDeadline: string | null,
  eventLinks: Pick<EventDeadlineLink, 'start_date' | 'planned_day'>[] = [],
  now: Date = new Date(),
): string | null {
  const today = todayLocal(now)
  const eventDates = eventLinks
    .map((l) => (l.planned_day && l.planned_day > l.start_date ? l.planned_day : l.start_date))
    .filter(Boolean)
    .sort()

  const upcomingEvent = eventDates.find((d) => d >= today) ?? null
  const fallbackEvent = upcomingEvent ?? (eventDates.length > 0 ? eventDates[eventDates.length - 1] : null)

  if (manualDeadline) {
    if (manualDeadline >= today) return manualDeadline
    if (fallbackEvent) return fallbackEvent
    return manualDeadline
  }
  return fallbackEvent
}

function parseIsoParts(date: string): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number)
  return [y, m, d]
}

function formatDaysHours(diffMs: number): string {
  const clamped = Math.max(0, diffMs)
  const days = Math.floor(clamped / DAY_MS)
  const hours = Math.floor((clamped % DAY_MS) / HOUR_MS)
  if (days > 0 && hours > 0) return `${days}d ${hours}h`
  if (days > 0) return `${days}d`
  if (hours > 0) return `${hours}h`
  return '<1h'
}

/**
 * Counts down to the start of the deadline day (midnight going into that day):
 * "11d 8h left" | "8h left" | "Due today!" | "15h overdue" | "2d 15h overdue";
 * null if no deadline or completed.
 */
export function deadlineLabel(
  deadline: string | null,
  status: CosplayStatus,
  now: Date = new Date(),
): string | null {
  if (!deadline || status === 'completed') return null
  const d = daysUntil(deadline, now)
  if (d === 0) return 'Due today!'
  const [y, m, day] = parseIsoParts(deadline)
  if (d > 0) {
    const startOfDeadline = new Date(y, m - 1, day, 0, 0, 0, 0).getTime()
    return `${formatDaysHours(startOfDeadline - now.getTime())} left`
  }
  const endOfDeadline = new Date(y, m - 1, day + 1, 0, 0, 0, 0).getTime()
  return `${formatDaysHours(now.getTime() - endOfDeadline)} overdue`
}

/** Shared "urgent" rule: overdue or due within 7 days (never for completed or no deadline). */
export function isDeadlineUrgent(
  deadline: string | null,
  status: CosplayStatus,
  now: Date = new Date(),
): boolean {
  if (!deadline || status === 'completed') return false
  return daysUntil(deadline, now) <= 7
}

/**
 * Calendar difference (years, months, days) from ISO date `from` to `to`.
 */
function calendarDiff(from: string, to: string): { years: number; months: number; days: number } {
  const [y1, m1, d1] = parseIsoParts(from)
  const [y2, m2, d2] = parseIsoParts(to)
  if (y2 < y1 || (y2 === y1 && (m2 < m1 || (m2 === m1 && d2 < d1)))) {
    return { years: 0, months: 0, days: 0 }
  }
  let years = y2 - y1
  let months = m2 - m1
  let days = d2 - d1
  if (days < 0) {
    const daysInPrevMonth = new Date(y2, m2 - 1, 0).getDate()
    days += daysInPrevMonth
    months -= 1
  }
  if (months < 0) {
    months += 12
    years -= 1
  }
  return { years, months, days }
}

function formatYmd({ years, months, days }: { years: number; months: number; days: number }): string {
  const parts: string[] = []
  if (years > 0) parts.push(`${years}y`)
  if (months > 0) parts.push(`${months}mo`)
  if (days > 0) parts.push(`${days}d`)
  return parts.join(' ')
}

/**
 * Time elapsed since `started_at`, split into years, months, and days:
 * - While active: "Started today" / "22d elapsed" / "2mo 6d elapsed" / "1y 3mo 4d elapsed"
 * - When completed with finished_at: "Took 1 day" / "Took 1mo 10d" / "Took 1y 2mo 4d"
 */
export function elapsedLabel(
  started_at: string | null,
  finished_at: string | null,
  status: CosplayStatus,
  now: Date = new Date(),
): string | null {
  if (!started_at) return null
  if (status === 'completed' && finished_at) {
    const diff = calendarDiff(started_at, finished_at)
    if (diff.years === 0 && diff.months === 0) {
      return `Took ${plural(Math.max(1, diff.days + 1), 'day')}`
    }
    return `Took ${formatYmd(diff)}`
  }
  if (status === 'completed') return null
  const diff = calendarDiff(started_at, todayLocal(now))
  if (diff.years === 0 && diff.months === 0 && diff.days === 0) return 'Started today'
  return `${formatYmd(diff)} elapsed`
}

const ISO = /^\d{4}-\d{2}-\d{2}$/

/** Returns an error message, or null when valid. Start dates can't be in the future. */
export function validateStartDate(date: string, now: Date = new Date()): string | null {
  if (!ISO.test(date)) return 'Pick a valid date'
  if (date > todayLocal(now)) return "Start date can't be in the future"
  return null
}

/** Returns an error message, or null when valid. Finish can be any day in the past or today, but not the future. */
export function validateFinishDate(
  finish: string,
  now: Date = new Date(),
): string | null {
  if (!ISO.test(finish)) return 'Pick a valid date'
  if (finish > todayLocal(now)) return "Finish date can't be in the future"
  return null
}

export type CrunchLevel = 'calm' | 'busy' | 'crunch'

export interface CrunchPace {
  remaining: number
  daysLeft: number
  perWeek: number
  level: CrunchLevel
  label: string
}

/**
 * Con-crunch pace helper: tells you how many elements per week you need to finish
 * before the deadline/event so you spot crunch early.
 */
export function crunchPace(
  remainingItems: number,
  deadline: string | null,
  status: CosplayStatus,
  now: Date = new Date(),
): CrunchPace | null {
  if (!deadline || status === 'completed' || remainingItems <= 0) return null
  const daysLeft = daysUntil(deadline, now)
  if (daysLeft <= 0) {
    return {
      remaining: remainingItems,
      daysLeft,
      perWeek: remainingItems * 7,
      level: 'crunch',
      label: `🔥 ${remainingItems} left · crunch time!`,
    }
  }
  const weeks = Math.max(daysLeft / 7, 1 / 7)
  const perWeek = Math.round((remainingItems / weeks) * 10) / 10
  const level: CrunchLevel =
    daysLeft <= 7 && remainingItems >= 2
      ? 'crunch'
      : perWeek >= 3.5
        ? 'crunch'
        : perWeek >= 1.5
          ? 'busy'
          : 'calm'
  const paceStr = daysLeft < 7
    ? `${remainingItems} left · ${daysLeft}d`
    : `${remainingItems} left · ~${perWeek}/wk`
  const icon = level === 'crunch' ? '🔥' : level === 'busy' ? '⚡' : '🌿'
  return { remaining: remainingItems, daysLeft, perWeek, level, label: `${icon} ${paceStr}` }
}
