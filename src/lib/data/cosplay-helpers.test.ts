import { describe, expect, it } from 'vitest'
import { buildCoverPath, initialOf, MAX_COVER_BYTES, toSummary, validateCoverFile, validateLifecycleDates } from './cosplay-helpers'
import type { Cosplay } from '@/lib/domain/types'

const base = { id: 'c1', character_name: 'Sailor Moon' } as Cosplay

describe('toSummary', () => {
  it('maps cosplay_events to event_ids and strips the join key', () => {
    const s = toSummary({ ...base, cosplay_events: [{ event_id: 'e1' }, { event_id: 'e2' }], items: [], time_logs: [] })
    expect(s.event_ids).toEqual(['e1', 'e2'])
    expect('cosplay_events' in s).toBe(false)
  })
  it('defaults missing relations to empty arrays', () => {
    const s = toSummary({ ...base })
    expect(s.items).toEqual([])
    expect(s.time_logs).toEqual([])
    expect(s.event_ids).toEqual([])
  })
})

describe('cover helpers', () => {
  it('builds a path in the user folder', () => {
    expect(buildCoverPath('u1', 'c1', { name: 'a.PNG', type: 'image/png' }, 123)).toBe('u1/c1-123.png')
    expect(buildCoverPath('u1', 'c1', { name: 'pic.JPeG', type: '' }, 5)).toBe('u1/c1-5.jpeg')
  })
  it('validates type and size', () => {
    expect(validateCoverFile({ type: 'image/png', size: 100 })).toBeNull()
    expect(validateCoverFile({ type: 'application/pdf', size: 100 })).toMatch(/image/)
    expect(validateCoverFile({ type: 'image/png', size: MAX_COVER_BYTES + 1 })).toBe('That image is over 10 MB — try a smaller one 📸')
    expect(validateCoverFile({ type: 'image/png', size: MAX_COVER_BYTES })).toBeNull()
    expect(validateCoverFile({ type: 'image/png', size: 8 * 1024 * 1024 })).toBeNull()
    expect(validateCoverFile({ type: 'image/png', size: 11 * 1024 * 1024 })).toMatch(/10 MB/)
  })
  it('validates lifecycle dates', () => {
    const now = new Date(2026, 5, 1) // 2026-06-01
    expect(validateLifecycleDates('in_progress', '2026-01-01', null, now)).toBeNull()
    expect(validateLifecycleDates('completed', '2026-01-01', '2026-02-01', now)).toBeNull()
    expect(validateLifecycleDates('completed', '2026-02-01', '2026-01-01', now)).toMatch(/before/)
    expect(validateLifecycleDates('completed', '2026-01-01', '2026-06-02', now)).toMatch(/future/)
    expect(validateLifecycleDates('in_progress', '2026-06-02', null, now)).toMatch(/future/)
    expect(validateLifecycleDates('in_progress', null, '2026-01-01', now)).toMatch(/Mark complete/)
    expect(validateLifecycleDates('completed', null, null, now)).toMatch(/Reopen/)
  })
  it('initialOf', () => {
    expect(initialOf(' miku')).toBe('M')
    expect(initialOf('')).toBe('?')
  })
})
