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

// ---------------------------------------------------------------------------
// Multi-select chips + multi-key sort (Round 3). Old Tab/ListFilters API above
// stays until the list UI migrates.
// ---------------------------------------------------------------------------

export type StatusChip = 'ideas' | 'in_progress' | 'completed' | 'archived'
export const STATUS_CHIPS: { key: StatusChip; label: string }[] = [
  { key: 'ideas', label: 'Ideas' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'archived', label: 'Archived' },
]

export interface SortSpec { key: SortKey; dir: SortDir }
export const DEFAULT_SORTS: SortSpec[] = [{ key: 'progress', dir: 'desc' }]

/** Empty `statuses` = no status restriction (archived hidden unless 'archived' is selected). */
export interface ChipFilters {
  statuses: StatusChip[]
  favouritesOnly: boolean
  search: string
  series: string | null
  eventId: string | null
  overBudgetOnly: boolean
}

export const DEFAULT_CHIP_FILTERS: ChipFilters = {
  statuses: [], favouritesOnly: false, search: '', series: null, eventId: null, overBudgetOnly: false,
}

function chipOf(c: CosplaySummary): StatusChip {
  if (c.is_archived) return 'archived'
  return c.status === 'planning' ? 'ideas' : c.status
}

export function filterCosplaysChips(list: CosplaySummary[], f: ChipFilters): CosplaySummary[] {
  const q = f.search.trim().toLowerCase()
  const series = f.series?.toLowerCase() ?? null
  return list.filter((c) => {
    const chip = chipOf(c)
    if (f.statuses.length === 0 ? chip === 'archived' : !f.statuses.includes(chip)) return false
    if (f.favouritesOnly && !c.is_favourite) return false
    if (q && !lc(c.character_name).includes(q) && !lc(c.series).includes(q)) return false
    if (series !== null && lc(c.series) !== series) return false
    if (f.eventId && !c.event_ids.includes(f.eventId)) return false
    if (f.overBudgetOnly && !isOverBudget(c)) return false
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
  const hasDeadline = list.some((c) => c.deadline)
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

export function chipCounts(list: CosplaySummary[]): Record<StatusChip | 'favourites', number> {
  const out = { ideas: 0, in_progress: 0, completed: 0, archived: 0, favourites: 0 }
  for (const c of list) {
    out[chipOf(c)]++
    // Excludes archived so the count matches the default (non-archived) view.
    if (c.is_favourite && !c.is_archived) out.favourites++
  }
  return out
}

const SORT_KEYS = new Set<string>(SORT_OPTIONS.map((o) => o.key))
const CHIP_KEYS = new Set<string>(STATUS_CHIPS.map((c) => c.key))
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null)

/** Validates untrusted (e.g. localStorage JSON) state; anything invalid falls back to defaults. */
export function parseListState(raw: unknown): { filters: ChipFilters; sorts: SortSpec[] } {
  const r = isObj(raw) ? raw : {}
  const f = isObj(r.filters) ? r.filters : r
  const statuses = Array.isArray(f.statuses)
    ? [...new Set(f.statuses.filter((s): s is StatusChip => typeof s === 'string' && CHIP_KEYS.has(s)))]
    : []
  const sorts: SortSpec[] = []
  if (Array.isArray(r.sorts)) {
    for (const s of r.sorts) {
      if (!isObj(s) || typeof s.key !== 'string' || !SORT_KEYS.has(s.key)) continue
      if (sorts.some((x) => x.key === s.key)) continue
      sorts.push({ key: s.key as SortKey, dir: s.dir === 'asc' || s.dir === 'desc' ? s.dir : defaultDirection(s.key as SortKey) })
    }
  }
  return {
    filters: {
      statuses,
      favouritesOnly: f.favouritesOnly === true,
      search: typeof f.search === 'string' ? f.search : '',
      series: str(f.series),
      eventId: str(f.eventId),
      overBudgetOnly: f.overBudgetOnly === true,
    },
    sorts: sorts.length ? sorts : DEFAULT_SORTS.map((s) => ({ ...s })),
  }
}
