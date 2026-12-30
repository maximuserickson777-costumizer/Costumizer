import { todayLocal } from './progress'
import type { PhotoshootStatus, PhotoshootWithPhotos } from './types'

export const MAX_SHOOT_PHOTOS = 5

export type PhotoshootSortKey = 'date_desc' | 'date_asc' | 'alpha' | 'character'

export function effectivePhotoshootStatus(
  shoot: Pick<PhotoshootWithPhotos, 'status' | 'shoot_date'>,
  today: string = todayLocal(),
): PhotoshootStatus {
  if (shoot.status === 'planned' || shoot.status === 'completed') return shoot.status
  if (shoot.shoot_date && shoot.shoot_date > today) return 'planned'
  return 'completed'
}

export function filterAndSortPhotoshoots(
  shoots: PhotoshootWithPhotos[],
  opts: { query?: string; cosplayId?: string; statusFilter?: 'all' | PhotoshootStatus; sort?: PhotoshootSortKey },
): PhotoshootWithPhotos[] {
  const q = (opts.query ?? '').trim().toLowerCase()
  const cosplayId = opts.cosplayId && opts.cosplayId !== 'all' ? opts.cosplayId : null
  const statusFilter = opts.statusFilter ?? 'all'
  const sort = opts.sort ?? 'date_desc'
  const today = todayLocal()

  const filtered = shoots.filter((s) => {
    if (cosplayId && s.cosplay_id !== cosplayId) return false
    if (statusFilter !== 'all' && effectivePhotoshootStatus(s, today) !== statusFilter) return false
    if (!q) return true
    const hay = [s.title, s.cosplay_name, s.cosplay_series, s.location, s.photographer, s.notes]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    return hay.includes(q)
  })

  return [...filtered].sort((a, b) => {
    if (sort === 'alpha') {
      return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' })
    }
    if (sort === 'character') {
      const ca = a.cosplay_name || '\uffff'
      const cb = b.cosplay_name || '\uffff'
      const cmp = ca.localeCompare(cb, undefined, { sensitivity: 'base' })
      return cmp !== 0 ? cmp : a.title.localeCompare(b.title, undefined, { sensitivity: 'base' })
    }
    if (sort === 'date_asc') {
      const da = a.shoot_date || '9999-12-31'
      const db = b.shoot_date || '9999-12-31'
      return da.localeCompare(db) || a.title.localeCompare(b.title)
    }
    // date_desc (default: newest date first, undated last)
    const da = a.shoot_date || ''
    const db = b.shoot_date || ''
    if (da && db) return db.localeCompare(da) || a.title.localeCompare(b.title)
    if (da) return -1
    if (db) return 1
    return (b.created_at ?? '').localeCompare(a.created_at ?? '')
  })
}

export function formatShootDate(date: string | null): string | null {
  if (!date) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return date
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  if (Number.isNaN(d.getTime())) return date
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
