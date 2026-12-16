import { budgetRemaining, minutesSpent, progressPercent, spent } from './progress'
import type { CosplaySummary } from './types'

export type Tab = 'all' | 'in_progress' | 'planning' | 'completed' | 'archived' | 'favourites'
export type SortKey =
  | 'updated' | 'progress' | 'time' | 'spent' | 'remaining'
  | 'deadline' | 'started' | 'name' | 'created'
export type SortDir = 'asc' | 'desc'

export interface ListFilters {
  tab: Tab
  search: string
  series: string | null
  eventId: string | null
  overBudgetOnly: boolean
}

export const DEFAULT_FILTERS: ListFilters = {
  tab: 'all', search: '', series: null, eventId: null, overBudgetOnly: false,
}

export const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'updated', label: 'Recently updated' },
  { key: 'progress', label: 'Progress' },
  { key: 'time', label: 'Time spent' },
  { key: 'spent', label: 'Money spent' },
  { key: 'remaining', label: 'Budget remaining' },
  { key: 'deadline', label: 'Deadline' },
  { key: 'started', label: 'Start date' },
  { key: 'name', label: 'Name' },
  { key: 'created', label: 'Date created' },
]

export function defaultDirection(key: SortKey): SortDir {
  return key === 'name' || key === 'deadline' ? 'asc' : 'desc'
}

const lc = (s: string | null | undefined) => (s ?? '').toLowerCase()

function matchesTab(c: CosplaySummary, tab: Tab): boolean {
  if (tab === 'archived') return c.is_archived
  if (c.is_archived) return false
  switch (tab) {
    case 'all': return true
    case 'favourites': return c.is_favourite
    default: return c.status === tab
  }
}

const isOverBudget = (c: CosplaySummary) => {
  const rem = budgetRemaining(c.budget, spent(c.items))
  return rem !== null && rem < 0
}

export function filterCosplays(list: CosplaySummary[], f: ListFilters): CosplaySummary[] {
  const q = f.search.trim().toLowerCase()
  const series = f.series?.toLowerCase() ?? null
  return list.filter((c) => {
    if (!matchesTab(c, f.tab)) return false
    if (q && !lc(c.character_name).includes(q) && !lc(c.series).includes(q)) return false
    if (series !== null && lc(c.series) !== series) return false
    if (f.eventId && !c.event_ids.includes(f.eventId)) return false
    if (f.overBudgetOnly && !isOverBudget(c)) return false
    return true
  })
}

type Value = number | string | null

function valueFor(c: CosplaySummary, key: SortKey): Value {
  switch (key) {
    case 'updated': return c.updated_at
    case 'created': return c.created_at
    case 'progress': return progressPercent(c.items, c.status)
    case 'time': return minutesSpent(c.time_logs)
    case 'spent': return spent(c.items)
    case 'remaining': return budgetRemaining(c.budget, spent(c.items))
    case 'deadline': return c.deadline
    case 'started': return c.started_at
    case 'name': return lc(c.character_name)
  }
}

const byName = (a: CosplaySummary, b: CosplaySummary) =>
  lc(a.character_name).localeCompare(lc(b.character_name))

export function sortCosplays(list: CosplaySummary[], key: SortKey, dir: SortDir): CosplaySummary[] {
  const sign = dir === 'asc' ? 1 : -1
  return [...list].sort((a, b) => {
    const va = valueFor(a, key)
    const vb = valueFor(b, key)
    if (va === null && vb !== null) return 1
    if (vb === null && va !== null) return -1
    if (va !== null && vb !== null && va !== vb) {
      const cmp = typeof va === 'number' && typeof vb === 'number'
        ? va - vb
        : String(va).localeCompare(String(vb))
      if (cmp !== 0) return sign * cmp
    }
    return byName(a, b)
  })
}

export function tabCounts(list: CosplaySummary[]): Record<Tab, number> {
  const tabs: Tab[] = ['all', 'in_progress', 'planning', 'completed', 'archived', 'favourites']
  return Object.fromEntries(
    tabs.map((t) => [t, list.filter((c) => matchesTab(c, t)).length]),
  ) as Record<Tab, number>
}

export function seriesOptions(list: CosplaySummary[]): string[] {
  const seen = new Map<string, string>()
  for (const c of list) {
    const s = c.series?.trim()
    if (s && !seen.has(s.toLowerCase())) seen.set(s.toLowerCase(), s)
  }
  return [...seen.values()].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
}
