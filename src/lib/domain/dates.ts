import { daysUntil, todayLocal } from './progress'
import type { CosplayStatus } from './types'

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

/** "12 days left" | "1 day left" | "Due today!" | "3 days overdue"; null if no deadline or completed. */
export function deadlineLabel(
  deadline: string | null,
  status: CosplayStatus,
  now: Date = new Date(),
): string | null {
  if (!deadline || status === 'completed') return null
  const d = daysUntil(deadline, now)
  if (d === 0) return 'Due today!'
  return d > 0 ? `${plural(d, 'day')} left` : `${plural(-d, 'day')} overdue`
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

/** "Day N" (inclusive, while in progress) or "Took N days" (finished − started + 1); else null. */
export function elapsedLabel(
  started_at: string | null,
  finished_at: string | null,
  status: CosplayStatus,
  now: Date = new Date(),
): string | null {
  if (!started_at) return null
  if (status === 'completed' && finished_at) {
    return `Took ${plural(Math.max(1, daysBetween(started_at, finished_at) + 1), 'day')}`
  }
  if (status === 'completed') return null
  return `Day ${Math.max(1, -daysUntil(started_at, now) + 1)}`
}

function daysBetween(from: string, to: string): number {
  const [y, m, d] = from.split('-').map(Number)
  const [y2, m2, d2] = to.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y, m - 1, d)) / 86_400_000)
}

const ISO = /^\d{4}-\d{2}-\d{2}$/

/** Returns an error message, or null when valid. Start dates can't be in the future. */
export function validateStartDate(date: string, now: Date = new Date()): string | null {
  if (!ISO.test(date)) return 'Pick a valid date'
  if (date > todayLocal(now)) return "Start date can't be in the future"
  return null
}

/** Returns an error message, or null when valid. Finish can't be before start or in the future. */
export function validateFinishDate(
  finish: string,
  start: string | null,
  now: Date = new Date(),
): string | null {
  if (!ISO.test(finish)) return 'Pick a valid date'
  if (finish > todayLocal(now)) return "Finish date can't be in the future"
  if (start && finish < start) return "Finish date can't be before the start date"
  return null
}
