'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { CosplayGrid, type ViewMode } from '@/components/cosplay/CosplayGrid'
import { ListControls } from '@/components/cosplay/ListControls'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { listCosplaySummaries, updateCosplay } from '@/lib/data/cosplays'
import { listEvents } from '@/lib/data/events'
import { getProfile } from '@/lib/data/profile'
import {
  DEFAULT_CHIP_FILTERS, DEFAULT_SORTS, filterCosplaysChips, parseListState, seriesOptions, sortCosplaysMulti,
  type ChipFilters, type SortSpec,
} from '@/lib/domain/sort-filter'
import type { ConEvent, CosplaySummary } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/client'
import { VIEW_KEY } from '@/components/settings/PreferencesForm'


const LIST_KEY = 'cosplanner.list'

export default function CosplaysPage() {
  const sb = useMemo(() => createClient(), [])
  const { toast } = useToast()
  const [cosplays, setCosplays] = useState<CosplaySummary[] | null>(null)
  const [events, setEvents] = useState<ConEvent[]>([])
  const [currency, setCurrency] = useState('USD')
  const [error, setError] = useState<string | null>(null)
  const [filters, setFilters] = useState<ChipFilters>(DEFAULT_CHIP_FILTERS)
  const [sorts, setSorts] = useState<SortSpec[]>(DEFAULT_SORTS)
  const [listLoaded, setListLoaded] = useState(false)
  const [view, setView] = useState<ViewMode>('cards')

  useEffect(() => {
    const saved = localStorage.getItem(VIEW_KEY)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved === 'cards' || saved === 'bubbles') setView(saved)
  }, [])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LIST_KEY)
      if (raw) {
        const parsed = parseListState(JSON.parse(raw))
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setFilters(parsed.filters); setSorts(parsed.sorts)
      }
    } catch { /* bad JSON or private mode: keep defaults */ }
    setListLoaded(true)
  }, [])

  useEffect(() => {
    if (!listLoaded) return
    try { localStorage.setItem(LIST_KEY, JSON.stringify({ filters, sorts })) } catch { /* private mode */ }
  }, [filters, sorts, listLoaded])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [list, profile, evs] = await Promise.all([
          listCosplaySummaries(sb),
          getProfile(sb),
          listEvents(sb).catch(() => [] as ConEvent[]),
        ])
        if (cancelled) return
        setCosplays(list)
        setCurrency(profile.currency)
        try { if (!localStorage.getItem(VIEW_KEY)) setView(profile.default_view ?? 'cards') } catch { /* private mode */ }
        setEvents(evs)
        // Drop saved filters that no longer match anything (deleted event / renamed series).
        const seriesLc = new Set(seriesOptions(list).map((s) => s.toLowerCase()))
        const eventIds = new Set(evs.map((e) => e.id))
        setFilters((f) => {
          const eventId = f.eventId && eventIds.has(f.eventId) ? f.eventId : null
          const series = f.series && seriesLc.has(f.series.toLowerCase()) ? f.series : null
          return eventId === f.eventId && series === f.series ? f : { ...f, eventId, series }
        })
      } catch {
        if (!cancelled) setError("We couldn't load your cosplays. The database might not be set up yet — check that the migrations have been run, then refresh. 🧵")
      }
    })()
    return () => { cancelled = true }
  }, [sb])

  const changeView = useCallback((v: ViewMode) => {
    setView(v)
    try { localStorage.setItem(VIEW_KEY, v) } catch { /* private mode */ }
  }, [])

  const toggleFavourite = useCallback(async (c: CosplaySummary) => {
    const next = !c.is_favourite
    const apply = (val: boolean) => setCosplays((prev) => prev?.map((x) => (x.id === c.id ? { ...x, is_favourite: val } : x)) ?? prev)
    apply(next)
    try {
      await updateCosplay(sb, c.id, { is_favourite: next })
    } catch {
      apply(!next)
      toast({ title: "Couldn't update that favourite", emoji: '🙈' })
    }
  }, [sb, toast])

  const visible = useMemo(
    () => (cosplays ? sortCosplaysMulti(filterCosplaysChips(cosplays, filters), sorts) : []),
    [cosplays, filters, sorts],
  )

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl">My cosplays 👗</h1>
        <Link href="/cosplays/new"><Button>＋ New cosplay</Button></Link>
      </div>
      {error ? (
        <div role="alert" className="sticker !transform-none p-6 text-center">
          <p className="text-4xl" aria-hidden="true">😿</p>
          <p className="mt-2">{error}</p>
        </div>
      ) : cosplays === null ? (
        <p role="status" className="text-center text-lg">Loading your wardrobe… 🪄</p>
      ) : (
        <>
          {cosplays.length > 0 && (
            <ListControls
              cosplays={cosplays} events={events} filters={filters} onFilters={setFilters}
              sorts={sorts} onSorts={setSorts}
              view={view} onView={changeView}
            />
          )}
          <CosplayGrid cosplays={visible} view={view} sb={sb} currency={currency} onToggleFavourite={toggleFavourite} hasAny={cosplays.length > 0} />
        </>
      )}
    </div>
  )
}
