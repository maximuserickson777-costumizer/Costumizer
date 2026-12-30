import type { CosplaySummary } from '@/lib/domain/types'
import {
  chipCounts, DEFAULT_CHIP_FILTERS, DEFAULT_SORT, defaultDirection, FILTER_TABS, seriesOptions, SORT_OPTIONS,
  type ChipFilters, type FilterTab, type SortKey, type SortSpec,
} from '@/lib/domain/sort-filter'
import type { ViewMode } from './CosplayGrid'

const selectCls = 'rounded-full border-2 border-ink/15 bg-white px-3 py-2 text-sm outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30'
const chipCls = (on: boolean) =>
  `font-display inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${on ? 'bg-candy shadow-[0_3px_0_rgb(59_47_92/0.15)]' : 'bg-white/80 hover:bg-lilac/30'}`

const TAB_ICON: Partial<Record<FilterTab, string>> = {
  favourites: '⭐ ',
  ideas: '💡 ',
  archived: '📦 ',
}

export type ListControlsProps = {
  cosplays: CosplaySummary[]
  filters: ChipFilters
  onFilters: (f: ChipFilters) => void
  sort: SortSpec
  onSort: (s: SortSpec) => void
  view: ViewMode
  onView: (v: ViewMode) => void
}

export function ListControls({ cosplays, filters, onFilters, sort, onSort, view, onView }: ListControlsProps) {
  const counts = chipCounts(cosplays)
  const series = seriesOptions(cosplays)
  const set = (patch: Partial<ChipFilters>) => onFilters({ ...filters, ...patch })
  const changeSortKey = (key: SortKey) => onSort({ key, dir: defaultDirection(key) })
  const flipSort = () => onSort({ ...sort, dir: sort.dir === 'asc' ? 'desc' : 'asc' })
  const reset = () => { onFilters(DEFAULT_CHIP_FILTERS); onSort({ ...DEFAULT_SORT }) }
  const currentSortLabel = SORT_OPTIONS.find((o) => o.key === sort.key)?.label ?? sort.key

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Cosplay status" className="flex flex-wrap items-center gap-2">
        {FILTER_TABS.map((t) => {
          const on = filters.tab === t.key
          return (
            <button key={t.key} type="button" aria-pressed={on} onClick={() => set({ tab: t.key })} className={chipCls(on)}>
              {TAB_ICON[t.key] ?? ''}{t.label}
              <span className="rounded-full bg-ink/10 px-2 text-xs">{counts[t.key]}</span>
            </button>
          )
        })}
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
        <div className="inline-flex items-center gap-1">
          <select
            aria-label="Sort cosplays by"
            className={selectCls}
            value={sort.key}
            onChange={(e) => changeSortKey(e.target.value as SortKey)}
          >
            {SORT_OPTIONS.map((o) => <option key={o.key} value={o.key}>Sort: {o.label}</option>)}
          </select>
          <button
            type="button"
            onClick={flipSort}
            aria-label={`Sort direction for ${currentSortLabel}: ${sort.dir === 'asc' ? 'ascending' : 'descending'}`}
            className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink/15 bg-white text-sm font-bold hover:bg-lilac/30 focus-visible:outline-2 focus-visible:outline-ink"
          >
            <span aria-hidden="true">{sort.dir === 'asc' ? '↑' : '↓'}</span>
          </button>
        </div>
        <button type="button" onClick={reset} className="px-1 text-sm font-semibold underline decoration-dotted underline-offset-4 hover:text-ink/70 focus-visible:outline-2 focus-visible:outline-ink">
          Reset
        </button>
        <div className="ml-auto flex overflow-hidden rounded-full border-2 border-ink/15 bg-white" role="group" aria-label="View">
          {([
            { key: 'cards', label: '🃏 Cards' },
            { key: 'bubbles', label: '🫧 Icons' },
            { key: 'list', label: '📋 List' },
          ] as const).map((v) => (
            <button
              key={v.key} type="button" aria-pressed={view === v.key} onClick={() => onView(v.key)}
              className={`px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink ${view === v.key ? 'bg-lilac/50' : 'hover:bg-lilac/20'}`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
