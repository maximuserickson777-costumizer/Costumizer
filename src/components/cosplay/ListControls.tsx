import type { ConEvent, CosplaySummary } from '@/lib/domain/types'
import {
  chipCounts, DEFAULT_CHIP_FILTERS, DEFAULT_SORTS, defaultDirection, seriesOptions, SORT_OPTIONS, STATUS_CHIPS,
  type ChipFilters, type SortKey, type SortSpec, type StatusChip,
} from '@/lib/domain/sort-filter'
import type { ViewMode } from './CosplayGrid'

const selectCls = 'rounded-full border-2 border-ink/15 bg-white px-3 py-2 text-sm outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30'
const chipCls = (on: boolean) =>
  `font-display inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${on ? 'bg-candy shadow-[0_3px_0_rgb(59_47_92/0.15)]' : 'bg-white/80 hover:bg-lilac/30'}`

export type ListControlsProps = {
  cosplays: CosplaySummary[]
  events: ConEvent[]
  filters: ChipFilters
  onFilters: (f: ChipFilters) => void
  sorts: SortSpec[]
  onSorts: (s: SortSpec[]) => void
  view: ViewMode
  onView: (v: ViewMode) => void
}

export function ListControls({ cosplays, events, filters, onFilters, sorts, onSorts, view, onView }: ListControlsProps) {
  const counts = chipCounts(cosplays)
  const series = seriesOptions(cosplays)
  const set = (patch: Partial<ChipFilters>) => onFilters({ ...filters, ...patch })
  const toggleStatus = (k: StatusChip) =>
    set({ statuses: filters.statuses.includes(k) ? filters.statuses.filter((x) => x !== k) : [...filters.statuses, k] })
  const toggleSort = (k: SortKey) =>
    onSorts(sorts.some((s) => s.key === k) ? (sorts.length > 1 ? sorts.filter((s) => s.key !== k) : sorts) : [...sorts, { key: k, dir: defaultDirection(k) }])
  const flipSort = (k: SortKey) => onSorts(sorts.map((s) => (s.key === k ? { ...s, dir: s.dir === 'asc' ? 'desc' : 'asc' } : s)))
  const reset = () => { onFilters(DEFAULT_CHIP_FILTERS); onSorts(DEFAULT_SORTS.map((s) => ({ ...s }))) }
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Cosplay status" className="flex flex-wrap items-center gap-2">
        {STATUS_CHIPS.map((t) => {
          const on = filters.statuses.includes(t.key)
          return (
            <button key={t.key} type="button" aria-pressed={on} onClick={() => toggleStatus(t.key)} className={chipCls(on)}>
              {t.key === 'ideas' ? '💡 ' : t.key === 'archived' ? '📦 ' : ''}{t.label}
              <span className="rounded-full bg-ink/10 px-2 text-xs">{counts[t.key]}</span>
            </button>
          )
        })}
        <button type="button" aria-pressed={filters.favouritesOnly} onClick={() => set({ favouritesOnly: !filters.favouritesOnly })} className={chipCls(filters.favouritesOnly)}>
          ⭐ Favourites <span className="rounded-full bg-ink/10 px-2 text-xs">{counts.favourites}</span>
        </button>
      </div>
      <div role="group" aria-label="Sort by" className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-ink/70">Sort:</span>
        {SORT_OPTIONS.map((o) => {
          const idx = sorts.findIndex((s) => s.key === o.key)
          const on = idx >= 0
          return (
            <span key={o.key} className="inline-flex items-center gap-1">
              <button type="button" aria-pressed={on} aria-label={on ? `${o.label}, sort ${idx + 1}` : undefined} onClick={() => toggleSort(o.key)} className={chipCls(on)}>
                {on && <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full bg-ink text-xs text-white">{idx + 1}</span>}
                {o.label}
              </button>
              {on && (
                <button
                  type="button" onClick={() => flipSort(o.key)}
                  aria-label={`Sort direction for ${o.label}: ${sorts[idx].dir === 'asc' ? 'ascending' : 'descending'}`}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-sm font-bold hover:bg-lilac/30 focus-visible:outline-2 focus-visible:outline-ink"
                >
                  <span aria-hidden="true">{sorts[idx].dir === 'asc' ? '↑' : '↓'}</span>
                </button>
              )}
            </span>
          )
        })}
        <button type="button" onClick={reset} className="text-sm font-semibold underline decoration-dotted underline-offset-4 hover:text-ink/70 focus-visible:outline-2 focus-visible:outline-ink">
          Reset
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search" aria-label="Search cosplays" placeholder="Search name or series…"
          value={filters.search} onChange={(e) => set({ search: e.target.value })}
          className="min-w-0 flex-1 basis-48 rounded-full border-2 border-ink/15 bg-white px-4 py-2 text-sm outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
        />
        <select aria-label="Filter by series" className={selectCls} value={filters.series ?? ''} onChange={(e) => set({ series: e.target.value || null })}>
          <option value="">All series</option>
          {series.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select aria-label="Filter by event" className={selectCls} value={filters.eventId ?? ''} onChange={(e) => set({ eventId: e.target.value || null })}>
          <option value="">All events</option>
          {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
        </select>
        <button
          type="button" aria-pressed={filters.overBudgetOnly}
          onClick={() => set({ overBudgetOnly: !filters.overBudgetOnly })}
          className={`${selectCls} ${filters.overBudgetOnly ? '!bg-red-100 !border-red-300' : ''}`}
        >
          💸 Over budget
        </button>
        <div className="ml-auto flex overflow-hidden rounded-full border-2 border-ink/15 bg-white" role="group" aria-label="View">
          {(['cards', 'bubbles'] as const).map((v) => (
            <button
              key={v} type="button" aria-pressed={view === v} onClick={() => onView(v)}
              className={`px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink ${view === v ? 'bg-lilac/50' : 'hover:bg-lilac/20'}`}
            >
              {v === 'cards' ? '🃏 Cards' : '🫧 Icons'}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
