import { describe, it, expect } from 'vitest'
import {
  DEFAULT_FILTERS, filterCosplays, sortCosplays, tabCounts, seriesOptions, defaultDirection,
} from './sort-filter'
import type { CosplaySummary } from './types'

const base: CosplaySummary = {
  id: '', user_id: 'u', character_name: '', series: null, variant: null, cover_image_path: null,
  notes: null, status: 'planning', is_favourite: false, is_archived: false, budget: null,
  started_at: null, finished_at: null, deadline: null, color: null,
  created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  items: [], time_logs: [], event_ids: [],
}
const A: CosplaySummary = {
  ...base, id: 'a', character_name: 'Rin', series: 'Fate', status: 'planning', is_favourite: true,
  deadline: '2027-03-01', budget: 100, event_ids: ['e1'],
  items: [{ price: 120, quantity: 1, status: 'done' }], time_logs: [{ minutes: 30 }],
}
const B: CosplaySummary = {
  ...base, id: 'b', character_name: 'aqua', series: 'Konosuba', status: 'in_progress',
  items: [{ price: 10, quantity: 1, status: 'todo' }], time_logs: [{ minutes: 90 }],
}
const C: CosplaySummary = {
  ...base, id: 'c', character_name: 'Zero', series: 'fate', status: 'completed', deadline: '2027-01-01',
  budget: 500, items: [{ price: 50, quantity: 1, status: 'done' }],
}
const D: CosplaySummary = {
  ...base, id: 'd', character_name: 'Dio', series: 'JoJo', status: 'in_progress',
  is_archived: true, is_favourite: true,
}
const all = [A, B, C, D]
const ids = (l: CosplaySummary[]) => l.map((c) => c.id)
const f = (o: object) => ({ ...DEFAULT_FILTERS, ...o })

describe('filterCosplays', () => {
  it('tabs', () => {
    expect(ids(filterCosplays(all, f({ tab: 'all' })))).toEqual(['a', 'b', 'c'])
    expect(ids(filterCosplays(all, f({ tab: 'archived' })))).toEqual(['d'])
    expect(ids(filterCosplays(all, f({ tab: 'favourites' })))).toEqual(['a'])
    expect(ids(filterCosplays(all, f({ tab: 'in_progress' })))).toEqual(['b'])
  })
  it('search matches character or series, case-insensitive', () => {
    expect(ids(filterCosplays(all, f({ search: 'rin' })))).toEqual(['a'])
    expect(ids(filterCosplays(all, f({ search: 'FATE' })))).toEqual(['a', 'c'])
  })
  it('series filter', () => {
    expect(ids(filterCosplays(all, f({ series: 'Fate' })))).toEqual(['a', 'c'])
  })
  it('event and over-budget', () => {
    expect(ids(filterCosplays(all, f({ eventId: 'e1' })))).toEqual(['a'])
    expect(ids(filterCosplays(all, f({ overBudgetOnly: true })))).toEqual(['a'])
  })
})

describe('sortCosplays', () => {
  const abc = [A, B, C]
  it('deadline nulls last both directions', () => {
    expect(ids(sortCosplays(abc, 'deadline', 'asc'))).toEqual(['c', 'a', 'b'])
    expect(ids(sortCosplays(abc, 'deadline', 'desc'))).toEqual(['a', 'c', 'b'])
  })
  it('remaining nulls last', () => {
    expect(ids(sortCosplays(abc, 'remaining', 'asc'))).toEqual(['a', 'c', 'b'])
  })
  it('name case-insensitive', () => {
    expect(ids(sortCosplays(abc, 'name', 'asc'))).toEqual(['b', 'a', 'c'])
  })
  it('does not mutate and works for other keys', () => {
    const input = [A, B, C]
    sortCosplays(input, 'time', 'desc')
    expect(ids(input)).toEqual(['a', 'b', 'c'])
    expect(ids(sortCosplays(abc, 'time', 'desc'))).toEqual(['b', 'a', 'c'])
    expect(ids(sortCosplays(abc, 'progress', 'desc'))).toEqual(['a', 'c', 'b'])
    expect(ids(sortCosplays(abc, 'spent', 'desc'))).toEqual(['a', 'c', 'b'])
  })
  it('defaultDirection', () => {
    expect(defaultDirection('name')).toBe('asc')
    expect(defaultDirection('deadline')).toBe('asc')
    expect(defaultDirection('progress')).toBe('desc')
  })
})

describe('tabCounts / seriesOptions', () => {
  it('counts', () => {
    expect(tabCounts(all)).toEqual({
      all: 3, in_progress: 1, planning: 1, completed: 1, archived: 1, favourites: 1,
    })
  })
  it('unique series, case-insensitive sorted', () => {
    expect(seriesOptions(all)).toEqual(['Fate', 'JoJo', 'Konosuba'])
  })
})
