import type { Cosplay, CosplaySummary } from '@/lib/domain/types'

export const MAX_COVER_BYTES = 5 * 1024 * 1024

type SummaryRow = Cosplay & {
  items?: CosplaySummary['items'] | null
  time_logs?: CosplaySummary['time_logs'] | null
  cosplay_events?: { event_id: string }[] | null
}

export function toSummary(row: SummaryRow): CosplaySummary {
  const { cosplay_events, items, time_logs, ...rest } = row
  return {
    ...rest,
    items: items ?? [],
    time_logs: time_logs ?? [],
    event_ids: (cosplay_events ?? []).map((e) => e.event_id),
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
  if (!file.type.startsWith('image/')) return 'Please choose an image file 🖼️'
  if (file.size > MAX_COVER_BYTES) return 'That picture is over 5 MB — try a smaller one 📏'
  return null
}

export function initialOf(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase()
}
