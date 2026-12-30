'use client'
/* eslint-disable @next/next/no-img-element */

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Camera, CircleDot, LayoutGrid, List, Plus, Search } from 'lucide-react'
import type { ViewMode } from '@/components/cosplay/CosplayGrid'
import { PhotoshootForm } from '@/components/photoshoots/PhotoshootForm'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { listCosplaySummaries } from '@/lib/data/cosplays'
import { isMissingSchemaError } from '@/lib/data/errors'
import { refPhotoUrl } from '@/lib/data/photos'
import { listPhotoshoots } from '@/lib/data/photoshoots'
import { frameImageStyle } from '@/lib/domain/image-frame'
import {
  effectivePhotoshootStatus,
  filterAndSortPhotoshoots,
  formatShootDate,
  MAX_SHOOT_PHOTOS,
  type PhotoshootSortKey,
} from '@/lib/domain/photoshoots'
import { daysUntil } from '@/lib/domain/progress'
import type { CosplaySummary, PhotoshootStatus, PhotoshootWithPhotos } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/client'

const SHOOT_VIEW_KEY = 'costumizer.shoots.view'
const SHOOT_VIEW_EVENT = 'costumizer:shoots-view'

const subscribeView = (cb: () => void) => {
  window.addEventListener('storage', cb)
  window.addEventListener(SHOOT_VIEW_EVENT, cb)
  return () => {
    window.removeEventListener('storage', cb)
    window.removeEventListener(SHOOT_VIEW_EVENT, cb)
  }
}
const getViewSnapshot = (): ViewMode => {
  try {
    const v = localStorage.getItem(SHOOT_VIEW_KEY)
    if (v === 'cards' || v === 'bubbles' || v === 'list') return v
  } catch { /* ignore */ }
  return 'cards'
}
const getServerView = (): ViewMode => 'cards'

function PhotoshootsContent() {
  const sb = useMemo(() => createClient(), [])
  const searchParams = useSearchParams()
  const { toast } = useToast()

  const [shoots, setShoots] = useState<PhotoshootWithPhotos[] | null>(null)
  const [cosplays, setCosplays] = useState<CosplaySummary[]>([])
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [characterFilter, setCharacterFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | PhotoshootStatus>('all')
  const [sort, setSort] = useState<PhotoshootSortKey>('date_desc')
  const view = useSyncExternalStore(subscribeView, getViewSnapshot, getServerView)
  const [adding, setAdding] = useState(() => searchParams.get('new') === '1')
  const defaultCosplayId = searchParams.get('cosplay')

  const changeView = useCallback((next: ViewMode) => {
    try { localStorage.setItem(SHOOT_VIEW_KEY, next) } catch { /* ignore */ }
    window.dispatchEvent(new Event(SHOOT_VIEW_EVENT))
  }, [])

  const load = useCallback(async () => {
    try {
      const [s, c] = await Promise.all([
        listPhotoshoots(sb),
        listCosplaySummaries(sb).catch(() => [] as CosplaySummary[]),
      ])
      setShoots(s)
      setCosplays(c)
      setError(null)
    } catch (err) {
      setError(
        isMissingSchemaError(err)
          ? 'Run migration 0012_photoshoots.sql in your Supabase SQL Editor to enable the Photoshoots tab 🛠️'
          : "We couldn't load your photoshoots right now — try refreshing 🙈",
      )
    }
  }, [sb])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])

  const characterOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const s of shoots ?? []) {
      if (s.cosplay_id && s.cosplay_name) map.set(s.cosplay_id, s.cosplay_name)
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]))
  }, [shoots])

  const plannedCount = useMemo(
    () => (shoots ?? []).filter((s) => effectivePhotoshootStatus(s) === 'planned').length,
    [shoots],
  )
  const completedCount = useMemo(
    () => (shoots ?? []).filter((s) => effectivePhotoshootStatus(s) === 'completed').length,
    [shoots],
  )

  const visible = useMemo(
    () => filterAndSortPhotoshoots(shoots ?? [], { query, cosplayId: characterFilter, statusFilter, sort }),
    [shoots, query, characterFilter, statusFilter, sort],
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">Photoshoots 📸</h1>
          <p className="text-sm text-ink/70">Plan upcoming shoots or archive finished ones — up to {MAX_SHOOT_PHOTOS} photos each (first photo is the cover).</p>
        </div>
        <Button onClick={() => setAdding(true)}>
          <Plus size={16} aria-hidden /> Add photoshoot
        </Button>
      </div>

      {!error && shoots && shoots.length > 0 && (
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/50" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search shoots, character, location, photographer…"
                aria-label="Search photoshoots"
                className="w-full rounded-2xl border-2 border-ink/15 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
              />
            </div>

            {characterOptions.length > 0 && (
              <select
                aria-label="Filter by character"
                value={characterFilter}
                onChange={(e) => setCharacterFilter(e.target.value)}
                className="rounded-2xl border-2 border-ink/15 bg-white px-3 py-2 text-sm"
              >
                <option value="all">All characters</option>
                {characterOptions.map(([id, name]) => (
                  <option key={id} value={id}>{name}</option>
                ))}
              </select>
            )}

            <div className="inline-flex overflow-hidden rounded-full border-2 border-ink/15 bg-white text-xs font-semibold" role="group" aria-label="View mode">
              {([
                { key: 'cards', label: 'Cards', Icon: LayoutGrid },
                { key: 'bubbles', label: 'Icons', Icon: CircleDot },
                { key: 'list', label: 'List', Icon: List },
              ] as const).map(({ key, label, Icon }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={view === key}
                  onClick={() => changeView(key)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 ${view === key ? 'bg-lilac/55' : 'hover:bg-lilac/20'}`}
                >
                  <Icon size={14} aria-hidden /> {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex overflow-hidden rounded-full border-2 border-ink/15 bg-white text-xs font-semibold" role="group" aria-label="Filter by status">
              <button
                type="button"
                aria-pressed={statusFilter === 'all'}
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1.5 ${statusFilter === 'all' ? 'bg-lilac/50' : 'hover:bg-lilac/20'}`}
              >
                All ({shoots.length})
              </button>
              <button
                type="button"
                aria-pressed={statusFilter === 'planned'}
                onClick={() => setStatusFilter('planned')}
                className={`px-3 py-1.5 ${statusFilter === 'planned' ? 'bg-butter' : 'hover:bg-lilac/20'}`}
              >
                🗓️ Planned ({plannedCount})
              </button>
              <button
                type="button"
                aria-pressed={statusFilter === 'completed'}
                onClick={() => setStatusFilter('completed')}
                className={`px-3 py-1.5 ${statusFilter === 'completed' ? 'bg-mint' : 'hover:bg-lilac/20'}`}
              >
                📸 Done ({completedCount})
              </button>
            </div>

            <div className="inline-flex overflow-hidden rounded-full border-2 border-ink/15 bg-white text-xs font-semibold" role="group" aria-label="Sort photoshoots">
              <button
                type="button"
                aria-pressed={sort === 'date_desc' || sort === 'date_asc'}
                onClick={() => setSort((prev) => (prev === 'date_desc' ? 'date_asc' : 'date_desc'))}
                className={`px-3 py-1.5 ${sort === 'date_desc' || sort === 'date_asc' ? 'bg-candy text-ink' : 'hover:bg-lilac/20'}`}
              >
                Date {sort === 'date_asc' ? '↑' : '↓'}
              </button>
              <button
                type="button"
                aria-pressed={sort === 'alpha'}
                onClick={() => setSort('alpha')}
                className={`px-3 py-1.5 ${sort === 'alpha' ? 'bg-lilac text-ink' : 'hover:bg-lilac/20'}`}
              >
                A–Z
              </button>
              <button
                type="button"
                aria-pressed={sort === 'character'}
                onClick={() => setSort('character')}
                className={`px-3 py-1.5 ${sort === 'character' ? 'bg-mint text-ink' : 'hover:bg-lilac/20'}`}
              >
                Character
              </button>
            </div>
          </div>
        </div>
      )}

      {error ? (
        <div className="sticker !transform-none p-6 text-center" role="alert">
          <p className="mb-1 text-4xl" aria-hidden="true">🛠️</p>
          <p>{error}</p>
        </div>
      ) : shoots === null ? (
        <p className="text-ink/60" role="status">Loading photoshoots…</p>
      ) : shoots.length === 0 ? (
        <div className="sticker !transform-none flex flex-col items-center gap-3 p-10 text-center">
          <div aria-hidden="true" className="text-6xl">📸✨</div>
          <p className="font-display text-2xl">No photoshoots yet!</p>
          <p className="max-w-md text-sm text-ink/70">
            Plan upcoming photoshoots or save your favorite finished sets with up to {MAX_SHOOT_PHOTOS} photos each, photographer credits, and character links.
          </p>
          <Button onClick={() => setAdding(true)}>Add your first photoshoot</Button>
        </div>
      ) : visible.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink/65">No photoshoots match your filter.</p>
      ) : view === 'list' ? (
        <ul className="sticker !transform-none divide-y divide-ink/10 overflow-hidden">
          {visible.map((shoot) => {
            const coverPhoto = shoot.photos[0]
            const coverUrl = coverPhoto ? refPhotoUrl(sb, coverPhoto.storage_path) : null
            const dateLabel = formatShootDate(shoot.shoot_date)
            const isPlanned = effectivePhotoshootStatus(shoot) === 'planned'
            const days = isPlanned && shoot.shoot_date ? daysUntil(shoot.shoot_date) : null
            return (
              <li key={shoot.id}>
                <Link
                  href={`/photoshoots/${shoot.id}`}
                  className="flex flex-wrap items-center gap-3 px-4 py-3 transition hover:bg-lilac/10"
                >
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-ink/15 bg-lilac/15">
                    {coverUrl ? (
                      <img src={coverUrl} alt="" style={frameImageStyle(coverPhoto?.frame)} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-ink/45">
                        <Camera size={16} aria-hidden />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 basis-48">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display truncate text-base font-semibold">{shoot.title}</span>
                      {isPlanned && (
                        <span className="rounded-full bg-butter/80 px-2 py-0.5 text-[10px] font-bold">
                          🗓️ Planned{days !== null && days >= 0 ? ` · ${days === 0 ? 'Today!' : `${days}d`}` : ''}
                        </span>
                      )}
                      {shoot.cosplay_name && (
                        <span className="rounded-full bg-lilac/25 px-2 py-0.5 text-[11px] font-semibold">👗 {shoot.cosplay_name}</span>
                      )}
                    </div>
                    <p className="truncate text-xs text-ink/65">
                      {[dateLabel && `📅 ${dateLabel}`, shoot.location && `📍 ${shoot.location}`, shoot.photographer && `📷 ${shoot.photographer}`].filter(Boolean).join(' · ') || 'No details yet'}
                    </p>
                  </div>
                  <span className="rounded-full bg-ink/10 px-2.5 py-0.5 text-xs font-bold tabular-nums">
                    {shoot.photos.length}/{MAX_SHOOT_PHOTOS}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      ) : view === 'bubbles' ? (
        <ul className="grid grid-cols-2 justify-items-center gap-x-4 gap-y-6 py-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {visible.map((shoot) => {
            const coverPhoto = shoot.photos[0]
            const coverUrl = coverPhoto ? refPhotoUrl(sb, coverPhoto.storage_path) : null
            const dateLabel = formatShootDate(shoot.shoot_date)
            const isPlanned = effectivePhotoshootStatus(shoot) === 'planned'
            return (
              <li key={shoot.id} className="flex w-36 flex-col items-center text-center">
                <Link href={`/photoshoots/${shoot.id}`} className="group flex flex-col items-center gap-2">
                  <div className="relative h-32 w-32 overflow-hidden rounded-full border-4 border-white bg-lilac/20 shadow-md transition group-hover:scale-105 group-hover:border-candy">
                    {coverUrl ? (
                      <img src={coverUrl} alt={shoot.title} style={frameImageStyle(coverPhoto?.frame)} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-ink/45">
                        <Camera size={32} aria-hidden />
                      </div>
                    )}
                    {isPlanned && (
                      <span className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-butter px-2 py-0.5 text-[10px] font-bold text-ink shadow">
                        🗓️ Planned
                      </span>
                    )}
                  </div>
                  <div className="w-full">
                    <p className="font-display truncate text-sm font-semibold">{shoot.title}</p>
                    <p className="truncate text-[11px] text-ink/65">
                      {[shoot.cosplay_name, dateLabel].filter(Boolean).join(' · ') || `${shoot.photos.length}/${MAX_SHOOT_PHOTOS} photos`}
                    </p>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((shoot) => {
            const coverPhoto = shoot.photos[0]
            const coverUrl = coverPhoto ? refPhotoUrl(sb, coverPhoto.storage_path) : null
            const dateLabel = formatShootDate(shoot.shoot_date)
            const isPlanned = effectivePhotoshootStatus(shoot) === 'planned'
            const days = isPlanned && shoot.shoot_date ? daysUntil(shoot.shoot_date) : null
            return (
              <li key={shoot.id}>
                <Link href={`/photoshoots/${shoot.id}`} className="sticker flex h-full flex-col overflow-hidden">
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-lilac/15">
                    {coverUrl ? (
                      <img src={coverUrl} alt={shoot.title} style={frameImageStyle(coverPhoto?.frame)} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-ink/45">
                        <Camera size={32} aria-hidden />
                        <span className="text-xs font-semibold">No cover photo yet</span>
                      </div>
                    )}
                    <span className="absolute right-2.5 top-2.5 rounded-full bg-ink/75 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      {shoot.photos.length}/{MAX_SHOOT_PHOTOS}
                    </span>
                    <div className="absolute left-2.5 top-2.5 flex max-w-[72%] flex-wrap gap-1">
                      {isPlanned && (
                        <span className="rounded-full bg-butter px-2.5 py-0.5 text-[11px] font-bold text-ink shadow-xs">
                          🗓️ Planned{days !== null && days >= 0 ? ` · ${days === 0 ? 'Today!' : `${days}d`}` : ''}
                        </span>
                      )}
                      {shoot.cosplay_name && (
                        <span className="truncate rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-bold text-ink shadow-xs">
                          👗 {shoot.cosplay_name}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col gap-1 p-4">
                    <h2 className="font-display truncate text-lg font-semibold">{shoot.title}</h2>
                    {dateLabel && <p className="text-xs font-semibold text-ink/70">📅 {dateLabel}</p>}
                    {shoot.location && <p className="truncate text-xs text-ink/65">📍 {shoot.location}</p>}
                    {shoot.photographer && <p className="truncate text-xs text-ink/65">📷 {shoot.photographer}</p>}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      <Modal open={adding} onClose={() => setAdding(false)} title="New photoshoot 📸" size="lg">
        <PhotoshootForm
          cosplays={cosplays}
          defaultCosplayId={defaultCosplayId}
          onCancel={() => setAdding(false)}
          onSaved={() => {
            setAdding(false)
            toast({ title: 'Photoshoot added!', emoji: '📸' })
            void load()
          }}
        />
      </Modal>
    </div>
  )
}

export default function PhotoshootsPage() {
  return (
    <Suspense fallback={<p className="text-ink/60" role="status">Loading photoshoots…</p>}>
      <PhotoshootsContent />
    </Suspense>
  )
}
