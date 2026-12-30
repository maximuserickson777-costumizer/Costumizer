import type { Cosplay, CosplaySummary, EventDeadlineLink } from '@/lib/domain/types'
import { todayLocal } from '@/lib/domain/progress'

export const MAX_COVER_BYTES = 10 * 1024 * 1024
export const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

type JoinedEvent = { start_date: string } | { start_date: string }[] | null

type SummaryRow = Cosplay & {
  items?: CosplaySummary['items'] | null
  time_logs?: CosplaySummary['time_logs'] | null
  cosplay_events?: { event_id: string; planned_day?: string | null; events?: JoinedEvent }[] | null
}

export function toSummary(row: SummaryRow): CosplaySummary {
  const { cosplay_events, items, time_logs, ...rest } = row
  const links = cosplay_events ?? []
  const event_deadlines: EventDeadlineLink[] = []
  for (const l of links) {
    const ev = Array.isArray(l.events) ? l.events[0] : l.events
    if (ev?.start_date) {
      event_deadlines.push({
        event_id: l.event_id,
        start_date: ev.start_date,
        planned_day: l.planned_day ?? null,
      })
    }
  }
  return {
    ...rest,
    items: items ?? [],
    time_logs: time_logs ?? [],
    event_ids: links.map((e) => e.event_id),
    event_deadlines,
  }
}

const EXT_BY_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif',
}

export function coverExtension(file: { name: string; type: string }): string {
  if (EXT_BY_TYPE[file.type]) return EXT_BY_TYPE[file.type]
  const m = /\.([a-z0-9]{1,5})$/i.exec(file.name)
  return m ? m[1].toLowerCase() : 'jpg'
}

export function buildCoverPath(userId: string, cosplayId: string, file: { name: string; type: string }, now = Date.now()): string {
  return `${userId}/${cosplayId}-${now}.${coverExtension(file)}`
}

/** Returns an error message, or null when the file is acceptable. */
export function validateCoverFile(file: { type: string; size: number }): string | null {
  if (!COVER_TYPES.includes(file.type)) return 'Please choose a JPG, PNG, WebP or GIF image 🖼️'
  if (file.size > MAX_COVER_BYTES) return 'That image is over 10 MB — try a smaller one 📸'
  return null
}

/** Returns an error message if the edited start/finish dates and status disagree, else null. */
export function validateLifecycleDates(
  status: string,
  startedAt: string | null | undefined,
  finishedAt: string | null | undefined,
  now: Date = new Date(),
): string | null {
  const today = todayLocal(now)
  if (startedAt && startedAt > today) return 'Start date can’t be in the future 📅'
  if (finishedAt && finishedAt > today) return 'Finish date can’t be in the future 📅'
  if (startedAt && finishedAt && finishedAt < startedAt) return 'Finished date can’t be before the start date 📅'
  if (finishedAt && status !== 'completed') return 'To set a finish date, use “Mark complete” on the cosplay page ✨'
  if (!finishedAt && status === 'completed') return 'This cosplay is completed — use “Reopen” on the cosplay page to clear its finish date.'
  return null
}

export function initialOf(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase()
}
