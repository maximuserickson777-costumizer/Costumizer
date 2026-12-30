'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { CosplayGrid, type ViewMode } from '@/components/cosplay/CosplayGrid'
import { ListControls } from '@/components/cosplay/ListControls'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { listCosplaySummaries, updateCosplay } from '@/lib/data/cosplays'
import { getProfile } from '@/lib/data/profile'
import {
  DEFAULT_CHIP_FILTERS, DEFAULT_SORT, filterCosplaysChips, parseListState, seriesOptions, sortCosplaysMulti,
  type ChipFilters, type SortSpec,
} from '@/lib/domain/sort-filter'
import type { CosplaySummary } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/client'
import { VIEW_KEY } from '@/components/settings/PreferencesForm'

const LIST_KEY = 'costumizer.list'

export default function CosplaysPage() {
  const sb = useMemo(() => createClient(), [])
  const { toast } = useToast()
  const [cosplays, setCosplays] = useState<CosplaySummary[] | null>(null)
  const [currency, setCurrency] = useState('USD')
  const [error, setError] = useState<string | null>(null)
  const [filters, setFilters] = useState<ChipFilters>(DEFAULT_CHIP_FILTERS)
  const [sort, setSort] = useState<SortSpec>(DEFAULT_SORT)
  const [listLoaded, setListLoaded] = useState(false)
  const [view, setView] = useState<ViewMode>('cards')

  useEffect(() => {
    const saved = localStorage.getItem(VIEW_KEY)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved === 'cards' || saved === 'bubbles' || saved === 'list') setView(saved)
  }, [])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LIST_KEY)
      if (raw) {
        const parsed = parseListState(JSON.parse(raw))
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setFilters(parsed.filters); setSort(parsed.sort)
      }
    } catch { /* bad JSON or private mode: keep defaults */ }
    setListLoaded(true)
  }, [])

  useEffect(() => {
    if (!listLoaded) return
    try { localStorage.setItem(LIST_KEY, JSON.stringify({ filters, sort })) } catch { /* private mode */ }
  }, [filters, sort, listLoaded])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [list, profile] = await Promise.all([
          listCosplaySummaries(sb),
          getProfile(sb),
        ])
        if (cancelled) return
        setCosplays(list)
        setCurrency(profile.currency)
        try { if (!localStorage.getItem(VIEW_KEY)) setView(profile.default_view ?? 'cards') } catch { /* private mode */ }
        // Drop saved series filter if that series no longer exists.
        const seriesLc = new Set(seriesOptions(list).map((s) => s.toLowerCase()))
        setFilters((f) => {
          const series = f.series && seriesLc.has(f.series.toLowerCase()) ? f.series : null
          return series === f.series ? f : { ...f, series }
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
    () => (cosplays ? sortCosplaysMulti(filterCosplaysChips(cosplays, filters), [sort]) : []),
    [cosplays, filters, sort],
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
              cosplays={cosplays} filters={filters} onFilters={setFilters}
              sort={sort} onSort={setSort}
              view={view} onView={changeView}
            />
          )}
          <CosplayGrid cosplays={visible} view={view} sb={sb} currency={currency} onToggleFavourite={toggleFavourite} hasAny={cosplays.length > 0} sortKey={sort.key} />
        </>
      )}
    </div>
  )
}
