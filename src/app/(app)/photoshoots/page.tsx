'use client'
/* eslint-disable @next/next/no-img-element */

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { Camera, Plus, Search } from 'lucide-react'
import { PhotoshootForm } from '@/components/photoshoots/PhotoshootForm'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { listCosplaySummaries } from '@/lib/data/cosplays'
import { isMissingSchemaError } from '@/lib/data/errors'
import { refPhotoUrl } from '@/lib/data/photos'
import { listPhotoshoots } from '@/lib/data/photoshoots'
import { filterAndSortPhotoshoots, formatShootDate, MAX_SHOOT_PHOTOS, type PhotoshootSortKey } from '@/lib/domain/photoshoots'
import type { CosplaySummary, PhotoshootWithPhotos } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/client'

function PhotoshootsContent() {
  const sb = useMemo(() => createClient(), [])
  const searchParams = useSearchParams()
  const { toast } = useToast()

  const [shoots, setShoots] = useState<PhotoshootWithPhotos[] | null>(null)
  const [cosplays, setCosplays] = useState<CosplaySummary[]>([])
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [characterFilter, setCharacterFilter] = useState('all')
  const [sort, setSort] = useState<PhotoshootSortKey>('date_desc')
  const [adding, setAdding] = useState(() => searchParams.get('new') === '1')
  const defaultCosplayId = searchParams.get('cosplay')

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

  const visible = useMemo(
    () => filterAndSortPhotoshoots(shoots ?? [], { query, cosplayId: characterFilter, sort }),
    [shoots, query, characterFilter, sort],
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">Photoshoots 📸</h1>
          <p className="text-sm text-ink/70">Up to {MAX_SHOOT_PHOTOS} photos per shoot — the first photo is your reference cover.</p>
        </div>
        <Button onClick={() => setAdding(true)}>
          <Plus size={16} aria-hidden /> Add photoshoot
        </Button>
      </div>

      {!error && shoots && shoots.length > 0 && (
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
            Save your favorite cosplay shoots with up to {MAX_SHOOT_PHOTOS} photos each, photographer credits, locations, and character links.
          </p>
          <Button onClick={() => setAdding(true)}>Add your first photoshoot</Button>
        </div>
      ) : visible.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink/65">No photoshoots match your filter.</p>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((shoot) => {
            const refPhoto = shoot.photos[0]
            const refUrl = refPhoto ? refPhotoUrl(sb, refPhoto.storage_path) : null
            const dateLabel = formatShootDate(shoot.shoot_date)
            return (
              <li key={shoot.id}>
                <Link href={`/photoshoots/${shoot.id}`} className="sticker flex h-full flex-col overflow-hidden">
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-lilac/15">
                    {refUrl ? (
                      <img src={refUrl} alt={shoot.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-ink/45">
                        <Camera size={32} aria-hidden />
                        <span className="text-xs font-semibold">No photos yet</span>
                      </div>
                    )}
                    <span className="absolute right-2.5 top-2.5 rounded-full bg-ink/75 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      {shoot.photos.length}/{MAX_SHOOT_PHOTOS}
                    </span>
                    {shoot.cosplay_name && (
                      <span className="absolute left-2.5 top-2.5 max-w-[70%] truncate rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-bold text-ink shadow-xs">
                        👗 {shoot.cosplay_name}
                      </span>
                    )}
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
