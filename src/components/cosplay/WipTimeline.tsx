'use client'
/* eslint-disable @next/next/no-img-element */

import { useId, useState, type FormEvent } from 'react'
import { Camera, ImagePlus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ImageLightbox } from '@/components/ui/ImageLightbox'
import { Input } from '@/components/ui/Input'
import { todayLocal } from '@/lib/domain/progress'
import type { Item, WipPhoto } from '@/lib/domain/types'

export type WipTimelineProps = {
  photos: WipPhoto[]
  items: Pick<Item, 'id' | 'name'>[]
  getUrl: (photo: { storage_path: string }) => string
  onAdd: (input: { file: File; caption: string | null; taken_on: string; item_id: string | null }) => Promise<void>
  onDelete: (photo: WipPhoto) => Promise<void> | void
}

export function WipTimeline({ photos, items, getUrl, onAdd, onDelete }: WipTimelineProps) {
  const inputId = useId()
  const [file, setFile] = useState<File | null>(null)
  const [caption, setCaption] = useState('')
  const [takenOn, setTakenOn] = useState(() => todayLocal())
  const [itemId, setItemId] = useState('')
  const [formOpen, setFormOpen] = useState(photos.length === 0)
  const [saving, setSaving] = useState(false)
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)

  const itemById = new Map(items.map((i) => [i.id, i.name]))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!file) return
    setSaving(true)
    try {
      await onAdd({
        file,
        caption: caption.trim() || null,
        taken_on: takenOn || todayLocal(),
        item_id: itemId || null,
      })
      setFile(null)
      setCaption('')
      setItemId('')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby="wip-heading" className="sticker !transform-none p-5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 id="wip-heading" className="font-display text-2xl">WIP Progress Journal 📷</h2>
          <span className="rounded-full bg-lilac/25 px-3 py-0.5 text-xs font-bold">{photos.length} milestone{photos.length === 1 ? '' : 's'}</span>
        </div>
        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="font-display inline-flex cursor-pointer items-center gap-1 rounded-full bg-candy/35 px-3 py-1 text-xs font-semibold transition hover:bg-candy/60"
        >
          <ImagePlus size={14} aria-hidden /> Add photo
        </button>
      </div>
      <p className="mb-4 text-sm text-ink/70">
        Document your build from raw foam & fabric to stage-ready! These also feed right into your printable Craftsmanship Build Book.
      </p>

      <details
        className="mb-4 rounded-2xl bg-sky/15 p-4"
        open={formOpen}
        onToggle={(e) => setFormOpen((e.currentTarget as HTMLDetailsElement).open)}
      >
        <summary className="font-display cursor-pointer text-base font-semibold">Add a WIP photo ✨</summary>
        <form onSubmit={submit} className="mt-3 flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <label htmlFor={inputId} className="text-sm font-semibold">Photo</label>
              <input
                id={inputId}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                required
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="rounded-2xl border-2 border-ink/15 bg-white px-3 py-2 text-sm"
              />
            </div>
            <Input label="Date" type="date" value={takenOn} max={todayLocal()} onChange={(e) => setTakenOn(e.target.value)} />
            <div className="flex flex-col gap-1">
              <label htmlFor="wip-item" className="text-sm font-semibold">Element (optional)</label>
              <select
                id="wip-item"
                value={itemId}
                onChange={(e) => setItemId(e.target.value)}
                className="rounded-2xl border-2 border-ink/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-lilac"
              >
                <option value="">General build</option>
                {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
            </div>
          </div>
          <Input
            label="Caption / milestone note"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Primed armor plates with 3 coats of Plasti Dip!"
          />
          <div>
            <Button type="submit" disabled={!file || saving}>
              <Camera size={16} aria-hidden /> {saving ? 'Uploading…' : 'Log WIP photo'}
            </Button>
          </div>
        </form>
      </details>

      {photos.length === 0 ? (
        <p className="text-center text-sm text-ink/60">No WIP snapshots yet — upload one as you craft!</p>
      ) : (
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((photo, idx) => {
            const url = getUrl(photo)
            const linkedItem = photo.item_id ? itemById.get(photo.item_id) : null
            return (
              <li key={photo.id} className="group flex flex-col overflow-hidden rounded-2xl border-2 border-ink/10 bg-white">
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-lilac/15">
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    aria-label={photo.caption ? `View WIP photo: ${photo.caption}` : `View WIP photo from ${photo.taken_on}`}
                    className="block h-full w-full cursor-zoom-in"
                  >
                    <img src={url} alt={photo.caption ?? 'WIP progress photo'} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                  </button>
                  <span className="absolute left-2 top-2 rounded-full bg-ink/75 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    {photo.taken_on}
                  </span>
                  <button
                    type="button"
                    onClick={() => void onDelete(photo)}
                    aria-label="Delete WIP photo"
                    className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 text-red-600 shadow hover:bg-red-100"
                  >
                    <Trash2 size={14} aria-hidden />
                  </button>
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3">
                  {linkedItem && (
                    <span className="w-fit rounded-full bg-lilac/25 px-2 py-0.5 text-[11px] font-bold">{linkedItem}</span>
                  )}
                  <p className="text-sm text-ink/85">{photo.caption || 'Progress snapshot ✨'}</p>
                </div>
              </li>
            )
          })}
        </ol>
      )}

      <ImageLightbox
        open={lightboxIdx !== null}
        images={photos.map((p) => ({ url: getUrl(p), alt: p.caption ? `${p.taken_on} — ${p.caption}` : `WIP ${p.taken_on}` }))}
        index={lightboxIdx ?? 0}
        onIndexChange={setLightboxIdx}
        onClose={() => setLightboxIdx(null)}
      />
    </section>
  )
}
