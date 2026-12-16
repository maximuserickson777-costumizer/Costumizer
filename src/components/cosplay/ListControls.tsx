'use client'

import type { ConEvent, CosplaySummary } from '@/lib/domain/types'
import {
  defaultDirection, seriesOptions, SORT_OPTIONS, tabCounts,
  type ListFilters, type SortDir, type SortKey, type Tab,
} from '@/lib/domain/sort-filter'
import type { ViewMode } from './CosplayGrid'

const TABS: { key: Tab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'planning', label: 'Planning' },
  { key: 'completed', label: 'Completed' },
  { key: 'favourites', label: '💖 Favourites' },
  { key: 'archived', label: '📦 Archived' },
]

const selectCls = 'rounded-full border-2 border-ink/15 bg-white px-3 py-2 text-sm outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30'

export type ListControlsProps = {
  cosplays: CosplaySummary[]
  events: ConEvent[]
  filters: ListFilters
  onFilters: (f: ListFilters) => void
  sort: SortKey
  dir: SortDir
  onSort: (key: SortKey, dir: SortDir) => void
  view: ViewMode
  onView: (v: ViewMode) => void
}

export function ListControls({ cosplays, events, filters, onFilters, sort, dir, onSort, view, onView }: ListControlsProps) {
  const counts = tabCounts(cosplays)
  const series = seriesOptions(cosplays)
  const set = (patch: Partial<ListFilters>) => onFilters({ ...filters, ...patch })
  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" aria-label="Cosplay status" className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const on = filters.tab === t.key
          return (
            <button
              key={t.key} type="button" role="tab" aria-selected={on}
              onClick={() => set({ tab: t.key })}
              className={`font-display rounded-full px-4 py-1.5 text-sm font-semibold transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${on ? 'bg-candy shadow-[0_3px_0_rgb(59_47_92/0.15)]' : 'bg-white/80 hover:bg-lilac/30'}`}
            >
              {t.label} <span className="ml-1 rounded-full bg-ink/10 px-2 text-xs">{counts[t.key]}</span>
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
        <select aria-label="Sort by" className={selectCls} value={sort} onChange={(e) => { const k = e.target.value as SortKey; onSort(k, defaultDirection(k)) }}>
          {SORT_OPTIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
        </select>
        <button
          type="button" className={selectCls}
          aria-label={`Sort direction: ${dir === 'asc' ? 'ascending' : 'descending'}. Click to flip.`}
          onClick={() => onSort(sort, dir === 'asc' ? 'desc' : 'asc')}
        >
          <span aria-hidden="true">{dir === 'asc' ? '↑ Asc' : '↓ Desc'}</span>
        </button>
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
              {v === 'cards' ? '🃏 Cards' : '🫧 Bubbles'}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
