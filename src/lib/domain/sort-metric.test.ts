import { describe, expect, it } from 'vitest'
import { cardSortMetric } from './sort-metric'
import type { CosplaySummary } from './types'

const now = new Date(2026, 11, 16, 15, 30)

const base: CosplaySummary = {
  id: 'c1', user_id: 'u1', character_name: 'Rin', series: 'Fate', variant: null,
  cover_image_path: null, notes: null, status: 'in_progress', is_favourite: false,
  is_archived: false, budget: 100, started_at: '2026-12-10', finished_at: null,
  deadline: '2026-12-20', color: null, category_order: null,
  created_at: '2026-11-05T12:00:00Z', updated_at: '2026-12-15T12:00:00Z',
  items: [
    { price: 40, quantity: 1, status: 'done' },
    { price: 80, quantity: 1, status: 'todo' },
  ],
  time_logs: [{ minutes: 135 }],
  event_ids: [],
}

describe('cardSortMetric', () => {
  it('shows progress bar for progress and name', () => {
    expect(cardSortMetric(base, 'progress', 'USD', now)).toMatchObject({ value: '50%', label: 'progress', showProgressBar: true })
    expect(cardSortMetric(base, 'name', 'USD', now)).toMatchObject({ value: '50%', label: 'progress', showProgressBar: true })
  })

  it('shows time, spent, and budget remaining', () => {
    expect(cardSortMetric(base, 'time', 'USD', now)).toMatchObject({ value: '2h 15m', label: 'time spent', showProgressBar: false })
    expect(cardSortMetric(base, 'spent', 'USD', now)).toMatchObject({ value: '$40', label: 'money spent' })
    expect(cardSortMetric(base, 'remaining', 'USD', now)).toMatchObject({ value: '$60', label: 'budget left' })
    const over = { ...base, budget: 25 }
    expect(cardSortMetric(over, 'remaining', 'USD', now)).toMatchObject({ value: '$15 over', urgent: true })
  })

  it('shows deadline with days/hours and elapsed time for started', () => {
    expect(cardSortMetric(base, 'deadline', 'USD', now)).toMatchObject({ value: '3d 8h left', urgent: true })
    expect(cardSortMetric(base, 'started', 'USD', now)).toMatchObject({ value: '6d 15h elapsed', label: 'time elapsed' })
    expect(cardSortMetric({ ...base, started_at: null }, 'started', 'USD', now)).toMatchObject({ value: 'Not started' })
  })

  it('formats updated and created dates', () => {
    expect(cardSortMetric(base, 'updated', 'USD', now).label).toBe('updated')
    expect(cardSortMetric(base, 'created', 'USD', now).label).toBe('created')
  })
})
