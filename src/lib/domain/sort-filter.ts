import { effectiveDeadline } from './dates'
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
    case 'deadline': return effectiveDeadline(c.deadline, c.event_deadlines)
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

// ---------------------------------------------------------------------------
// Single-select top filter tabs (All, Favourites, Completed, In progress, Ideas, Archived)
// + single sort dropdown.
// ---------------------------------------------------------------------------

export type FilterTab = 'all' | 'favourites' | 'completed' | 'in_progress' | 'ideas' | 'archived'
export const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'favourites', label: 'Favourites' },
  { key: 'completed', label: 'Completed' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'ideas', label: 'Ideas' },
  { key: 'archived', label: 'Archived' },
]

export interface SortSpec { key: SortKey; dir: SortDir }
export const DEFAULT_SORT: SortSpec = { key: 'progress', dir: 'desc' }
export const DEFAULT_SORTS: SortSpec[] = [DEFAULT_SORT]

/** Single-select top filter tab ("all" shows everything except archived). */
export interface ChipFilters {
  tab: FilterTab
  search: string
  series: string | null
}

export const DEFAULT_CHIP_FILTERS: ChipFilters = {
  tab: 'all', search: '', series: null,
}

function matchesFilterTab(c: CosplaySummary, tab: FilterTab): boolean {
  if (tab === 'archived') return c.is_archived
  if (c.is_archived) return false
  switch (tab) {
    case 'all': return true
    case 'favourites': return c.is_favourite
    case 'ideas': return c.status === 'planning'
    case 'in_progress': return c.status === 'in_progress'
    case 'completed': return c.status === 'completed'
  }
}

export function filterCosplaysChips(list: CosplaySummary[], f: ChipFilters): CosplaySummary[] {
  const q = f.search.trim().toLowerCase()
  const series = f.series?.toLowerCase() ?? null
  return list.filter((c) => {
    if (!matchesFilterTab(c, f.tab)) return false
    if (q && !lc(c.character_name).includes(q) && !lc(c.series).includes(q)) return false
    if (series !== null && lc(c.series) !== series) return false
    return true
  })
}

function compareValues(va: Value, vb: Value, sign: number): number {
  if (va === null && vb === null) return 0
  if (va === null) return 1
  if (vb === null) return -1
  if (va === vb) return 0
  const cmp = typeof va === 'number' && typeof vb === 'number'
    ? va - vb
    : String(va).localeCompare(String(vb))
  return sign * cmp
}

export function sortCosplaysMulti(list: CosplaySummary[], sorts: SortSpec[]): CosplaySummary[] {
  const hasDeadline = list.some((c) => effectiveDeadline(c.deadline, c.event_deadlines))
  const active = (sorts.length ? sorts : DEFAULT_SORTS)
    .filter((s) => s.key !== 'deadline' || hasDeadline)
  const base = active.length ? active : DEFAULT_SORTS
  const specs = base.some((s) => s.key === 'progress') ? base : [...base, ...DEFAULT_SORTS]
  return [...list].sort((a, b) => {
    for (const s of specs) {
      const cmp = compareValues(valueFor(a, s.key), valueFor(b, s.key), s.dir === 'asc' ? 1 : -1)
      if (cmp !== 0) return cmp
    }
    return byName(a, b)
  })
}

export function chipCounts(list: CosplaySummary[]): Record<FilterTab, number> {
  const out: Record<FilterTab, number> = { all: 0, favourites: 0, completed: 0, in_progress: 0, ideas: 0, archived: 0 }
  for (const c of list) {
    if (c.is_archived) {
      out.archived++
      continue
    }
    out.all++
    if (c.is_favourite) out.favourites++
    if (c.status === 'planning') out.ideas++
    else out[c.status]++
  }
  return out
}

const SORT_KEYS = new Set<string>(SORT_OPTIONS.map((o) => o.key))
const FILTER_TAB_KEYS = new Set<string>(FILTER_TABS.map((t) => t.key))
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null)

function parseSortSpec(v: unknown): SortSpec | null {
  if (!isObj(v) || typeof v.key !== 'string' || !SORT_KEYS.has(v.key)) return null
  const key = v.key as SortKey
  return { key, dir: v.dir === 'asc' || v.dir === 'desc' ? v.dir : defaultDirection(key) }
}

/** Validates untrusted (e.g. localStorage JSON) state; anything invalid falls back to defaults. */
export function parseListState(raw: unknown): { filters: ChipFilters; sort: SortSpec } {
  const r = isObj(raw) ? raw : {}
  const f = isObj(r.filters) ? r.filters : r
  let tab: FilterTab = 'all'
  if (typeof f.tab === 'string' && FILTER_TAB_KEYS.has(f.tab)) {
    tab = f.tab as FilterTab
  } else if (f.favouritesOnly === true) {
    tab = 'favourites'
  } else if (Array.isArray(f.statuses)) {
    const first = f.statuses.find((s): s is FilterTab => typeof s === 'string' && FILTER_TAB_KEYS.has(s))
    if (first) tab = first
  }
  let sort: SortSpec | null = parseSortSpec(r.sort)
  if (!sort && Array.isArray(r.sorts)) {
    for (const s of r.sorts) {
      sort = parseSortSpec(s)
      if (sort) break
    }
  }
  return {
    filters: {
      tab,
      search: typeof f.search === 'string' ? f.search : '',
      series: str(f.series),
    },
    sort: sort ?? { ...DEFAULT_SORT },
  }
}
