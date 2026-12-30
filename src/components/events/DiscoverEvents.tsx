'use client'

import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, Globe, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { EventInput } from '@/lib/data/events'
import {
  CON_TAGS,
  formatConLocation,
  monthLabel,
  resolveConventionDates,
  searchConDirectory,
  type ConTag,
  type DirectoryConvention,
} from '@/lib/domain/con-directory'
import { formatEventDates } from '@/lib/domain/events'

export type DiscoverEventsProps = {
  onSelect: (prefill: Partial<EventInput>) => void
}

export function DiscoverEvents({ onSelect }: DiscoverEventsProps) {
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<ConTag | 'all'>('all')
  const [webState, setWebState] = useState<{ query: string; results: DirectoryConvention[]; loading: boolean }>({
    query: '',
    results: [],
    loading: false,
  })

  const localResults = useMemo(() => searchConDirectory(query, tag), [query, tag])
  const trimmed = query.trim()

  useEffect(() => {
    if (trimmed.length < 3) return
    let cancelled = false
    const timer = setTimeout(async () => {
      setWebState((prev) => ({ ...prev, query: trimmed, loading: true }))
      try {
        const res = await fetch(`/api/events/search?q=${encodeURIComponent(trimmed)}&tag=${encodeURIComponent(tag)}&web=1`)
        if (!res.ok || cancelled) return
        const json = (await res.json()) as { results?: DirectoryConvention[] }
        if (!cancelled) {
          setWebState({
            query: trimmed,
            results: (json.results ?? []).filter((r) => r.source === 'web'),
            loading: false,
          })
        }
      } catch {
        if (!cancelled) setWebState({ query: trimmed, results: [], loading: false })
      }
    }, 350)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [trimmed, tag])

  const webResults = trimmed.length >= 3 && webState.query === trimmed ? webState.results : []
  const searchingWeb = trimmed.length >= 3 && webState.query === trimmed && webState.loading

  function pick(con: DirectoryConvention) {
    const { start_date, end_date, confirmed2027 } = resolveConventionDates(con)
    const fullLocation = con.location === 'See event site' ? null : formatConLocation(con)
    onSelect({
      name: con.name,
      location: fullLocation,
      start_date,
      end_date,
      url: con.url,
      notes: con.source === 'web'
        ? (con.summary ? `${con.summary} — Double-check exact 2027 dates on the official site.` : 'Double-check exact 2027 dates on the official site.')
        : confirmed2027
          ? null
          : `Usually held in ${monthLabel(con.typicalMonth)} — confirm exact 2027 dates on the official site.`,
    })
  }

  const allShown = [...localResults, ...webResults]

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink/75">
        Search <strong>2027</strong> Comic Cons, FAN EXPOs, Anime Cons &amp; Gaming Expos by name, venue, or city — dates &amp; location autofill automatically (and stay editable!).
      </p>

      <div className="relative">
        <Search size={16} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/50" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Comic Con, FAN EXPO, Anime Expo, Chicago, Orlando, London…"
          aria-label="Search conventions"
          className="w-full rounded-2xl border-2 border-ink/15 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          aria-pressed={tag === 'all'}
          onClick={() => setTag('all')}
          className={`rounded-full px-3 py-1 text-xs font-bold transition ${tag === 'all' ? 'bg-candy text-ink' : 'bg-ink/10 hover:bg-lilac/30'}`}
        >
          All ({searchConDirectory(query, 'all').length})
        </button>
        {CON_TAGS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tag === t}
            onClick={() => setTag(t)}
            className={`rounded-full px-3 py-1 text-xs font-bold transition ${tag === t ? 'bg-lilac text-ink' : 'bg-ink/10 hover:bg-lilac/30'}`}
          >
            {t}
          </button>
        ))}
      </div>

      {searchingWeb && (
        <p className="flex items-center gap-1.5 text-xs text-ink/60">
          <Globe size={13} aria-hidden /> Searching more regional conventions online…
        </p>
      )}

      {allShown.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-ink/15 p-6 text-center text-sm text-ink/70">
          No conventions matched &ldquo;{query}&rdquo;. You can still add any custom event manually!
        </div>
      ) : (
        <ul className="grid max-h-[55vh] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
          {allShown.map((con) => {
            const dates = resolveConventionDates(con)
            return (
              <li
                key={con.id}
                className="flex flex-col gap-2 rounded-2xl border-2 border-ink/10 bg-white p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-semibold leading-snug">{con.name}</h3>
                    <p className="text-xs text-ink/75">
                      📍 {formatConLocation(con)}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold">
                      {dates.confirmed2027 ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          ✅ {formatEventDates(dates.start_date, dates.end_date)}
                        </span>
                      ) : (
                        <span className="text-ink/60">
                          🗓️ Est. {monthLabel(con.typicalMonth)} 2027
                        </span>
                      )}
                    </p>
                  </div>
                  {con.url && (
                    <a
                      href={con.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${con.name} website`}
                      className="shrink-0 rounded-full p-1.5 text-ink/60 hover:bg-lilac/25 hover:text-ink"
                    >
                      <ExternalLink size={14} aria-hidden />
                    </a>
                  )}
                </div>
                {con.summary && <p className="line-clamp-2 text-xs text-ink/65">{con.summary}</p>}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-1">
                    {con.tags.map((t) => (
                      <span key={t} className="rounded-full bg-lilac/20 px-2 py-0.5 text-[10px] font-bold">{t}</span>
                    ))}
                    {con.source === 'web' && (
                      <span className="rounded-full bg-sky/30 px-2 py-0.5 text-[10px] font-bold">🌐 Web</span>
                    )}
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => pick(con)}>
                    <Plus size={14} aria-hidden /> Add event
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
