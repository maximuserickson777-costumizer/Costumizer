import { describe, it, expect } from 'vitest'
import {
  DEFAULT_FILTERS, filterCosplays, sortCosplays, tabCounts, seriesOptions, defaultDirection,
  DEFAULT_CHIP_FILTERS, DEFAULT_SORTS, filterCosplaysChips, sortCosplaysMulti, chipCounts, parseListState,
} from './sort-filter'
import type { CosplaySummary } from './types'

const base: CosplaySummary = {
  id: '', user_id: 'u', character_name: '', series: null, variant: null, cover_image_path: null,
  notes: null, status: 'planning', is_favourite: false, is_archived: false, budget: null,
  started_at: null, finished_at: null, deadline: null, color: null, category_order: null,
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

describe('chips filter', () => {
  const ids = (l: CosplaySummary[]) => l.map((c) => c.id)
  const all = [A, B, C, D]
  it('hides archived by default, multi-select statuses', () => {
    expect(ids(filterCosplaysChips(all, DEFAULT_CHIP_FILTERS))).toEqual(['a', 'b', 'c'])
    expect(ids(filterCosplaysChips(all, { ...DEFAULT_CHIP_FILTERS, statuses: ['ideas', 'completed'] }))).toEqual(['a', 'c'])
    expect(ids(filterCosplaysChips(all, { ...DEFAULT_CHIP_FILTERS, statuses: ['archived', 'in_progress'] }))).toEqual(['b', 'd'])
  })
  it('combines favourites with statuses and search', () => {
    expect(ids(filterCosplaysChips(all, { ...DEFAULT_CHIP_FILTERS, favouritesOnly: true }))).toEqual(['a'])
    expect(ids(filterCosplaysChips(all, { ...DEFAULT_CHIP_FILTERS, favouritesOnly: true, statuses: ['archived'] }))).toEqual(['d'])
    expect(ids(filterCosplaysChips(all, { ...DEFAULT_CHIP_FILTERS, search: 'fate' }))).toEqual(['a', 'c'])
    expect(ids(filterCosplaysChips(all, { ...DEFAULT_CHIP_FILTERS, overBudgetOnly: true }))).toEqual(['a'])
  })
  it('counts chips', () => {
    expect(chipCounts(all)).toEqual({ ideas: 1, in_progress: 1, completed: 1, archived: 1, favourites: 1 })
  })
})

describe('sortCosplaysMulti', () => {
  const ids = (l: CosplaySummary[]) => l.map((c) => c.id)
  it('defaults to progress desc when empty', () => {
    expect(DEFAULT_SORTS).toEqual([{ key: 'progress', dir: 'desc' }])
    expect(ids(sortCosplaysMulti([A, B, C], []))).toEqual(ids(sortCosplaysMulti([A, B, C], DEFAULT_SORTS)))
    expect(ids(sortCosplaysMulti([A, B, C], []))).toEqual(['a', 'c', 'b']) // A,C at 100% (name tiebreak), B last
  })
  it('applies keys in order with tiebreak by later key then name', () => {
    const x = { ...B, id: 'x', character_name: 'Beta', time_logs: [{ minutes: 5 }] }
    const y = { ...B, id: 'y', character_name: 'Alpha', time_logs: [{ minutes: 500 }] }
    expect(ids(sortCosplaysMulti([x, y], [{ key: 'progress', dir: 'desc' }, { key: 'time', dir: 'desc' }]))).toEqual(['y', 'x'])
    expect(ids(sortCosplaysMulti([x, y], [{ key: 'progress', dir: 'desc' }]))).toEqual(['y', 'x'])
  })
  it('puts nulls last regardless of direction', () => {
    expect(ids(sortCosplaysMulti([A, B, C], [{ key: 'deadline', dir: 'asc' }]))).toEqual(['c', 'a', 'b'])
    expect(ids(sortCosplaysMulti([A, B, C], [{ key: 'deadline', dir: 'desc' }]))).toEqual(['a', 'c', 'b'])
  })
  it('skips deadline when nobody has one, falling through to next key', () => {
    const l = [{ ...A, deadline: null }, { ...B }, { ...C, deadline: null }]
    expect(ids(sortCosplaysMulti(l, [{ key: 'deadline', dir: 'asc' }, { key: 'time', dir: 'desc' }]))).toEqual(['b', 'a', 'c'])
  })
  it('falls back to progress desc when deadline is the only key and nobody has one', () => {
    const l = [{ ...B }, { ...A, deadline: null }]
    expect(ids(sortCosplaysMulti(l, [{ key: 'deadline', dir: 'asc' }]))).toEqual(['a', 'b'])
  })
  it('orders the no-deadline group by progress desc under a deadline sort', () => {
    const d1 = { ...A, id: 'd1', character_name: 'Zed', deadline: '2027-01-01', items: [] }
    const n1 = { ...B, id: 'n1', character_name: 'Amy' } // 0% no deadline
    const n2 = { ...A, id: 'n2', character_name: 'Zoe', deadline: null } // 100% no deadline
    expect(ids(sortCosplaysMulti([n1, n2, d1], [{ key: 'deadline', dir: 'asc' }]))).toEqual(['d1', 'n2', 'n1'])
  })
  it('does not mutate input', () => {
    const l = [A, B, C]
    sortCosplaysMulti(l, [{ key: 'name', dir: 'asc' }])
    expect(ids(l)).toEqual(['a', 'b', 'c'])
  })
})

describe('parseListState', () => {
  it('falls back to defaults for junk', () => {
    for (const raw of [null, undefined, 5, 'x', [], {}]) {
      const r = parseListState(raw)
      expect(r.filters).toEqual(DEFAULT_CHIP_FILTERS)
      expect(r.sorts).toEqual(DEFAULT_SORTS)
    }
  })
  it('keeps valid values, drops invalid', () => {
    const r = parseListState({
      filters: { statuses: ['ideas', 'bogus', 'ideas'], favouritesOnly: true, search: 'rin', series: '', eventId: 'e1', overBudgetOnly: 'yes' },
      sorts: [{ key: 'name', dir: 'asc' }, { key: 'nope', dir: 'asc' }, { key: 'time', dir: 'sideways' }, { key: 'name', dir: 'desc' }],
    })
    expect(r.filters).toEqual({ statuses: ['ideas'], favouritesOnly: true, search: 'rin', series: null, eventId: 'e1', overBudgetOnly: false })
    expect(r.sorts).toEqual([{ key: 'name', dir: 'asc' }, { key: 'time', dir: 'desc' }])
  })
})
