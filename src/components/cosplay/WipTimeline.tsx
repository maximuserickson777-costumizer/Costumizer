'use client'
/* eslint-disable @next/next/no-img-element */

import { useEffect, useId, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { Camera, ImagePlus, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ImageLightbox } from '@/components/ui/ImageLightbox'
import { Input } from '@/components/ui/Input'
import { todayLocal } from '@/lib/domain/progress'
import type { Item, WipPhoto } from '@/lib/domain/types'

export type WipTimelineProps = {
  photos: WipPhoto[]
  items: Pick<Item, 'id' | 'name'>[]
  getUrl: (photo: { storage_path: string }) => string
  onAdd: (input: { files: File[]; caption: string | null; taken_on: string; item_id: string | null }) => Promise<void>
  onDelete: (photo: WipPhoto) => Promise<void> | void
}

export function WipTimeline({ photos, items, getUrl, onAdd, onDelete }: WipTimelineProps) {
  const inputId = useId()
  const panelId = useId()
  const [open, setOpen] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [caption, setCaption] = useState('')
  const [takenOn, setTakenOn] = useState(() => todayLocal())
  const [itemId, setItemId] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)

  const previews = useMemo(() => files.map((f) => ({ file: f, url: URL.createObjectURL(f) })), [files])
  useEffect(() => {
    return () => { previews.forEach((p) => URL.revokeObjectURL(p.url)) }
  }, [previews])

  const itemById = new Map(items.map((i) => [i.id, i.name]))

  function handlePickFiles(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (picked.length === 0) return
    setFiles((prev) => [...prev, ...picked].slice(0, 10))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (files.length === 0) return
    setSaving(true)
    try {
      await onAdd({
        files,
        caption: caption.trim() || null,
        taken_on: takenOn || todayLocal(),
        item_id: itemId || null,
      })
      setFiles([])
      setCaption('')
      setItemId('')
      setFormOpen(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby="wip-heading" className="sticker !transform-none p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className="flex flex-1 items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <span id="wip-heading" className="font-display flex items-center gap-2 text-2xl font-semibold">
            <span aria-hidden="true" className={`inline-block text-lg transition-transform motion-reduce:transition-none ${open ? '' : '-rotate-90'}`}>▾</span>
            WIP Progress Journal 📷
          </span>
          <span className="rounded-full bg-lilac/25 px-2.5 py-0.5 text-xs font-bold tabular-nums">
            {photos.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => { setOpen(true); setFormOpen(true) }}
          className="font-display inline-flex cursor-pointer items-center gap-1 rounded-full bg-candy/35 px-3 py-1 text-xs font-semibold transition hover:bg-candy/60"
        >
          <ImagePlus size={14} aria-hidden /> Add photos
        </button>
      </div>

      {open && (
        <div id={panelId} className="mt-4 flex flex-col gap-4">
          <p className="text-sm text-ink/70">
            Document your build from raw foam &amp; fabric to stage-ready! Upload one or multiple photos at a time.
          </p>

          <details
            className="rounded-2xl bg-sky/15 p-4"
            open={formOpen || photos.length === 0}
            onToggle={(e) => setFormOpen((e.currentTarget as HTMLDetailsElement).open)}
          >
            <summary className="font-display cursor-pointer text-base font-semibold">Upload WIP photos ✨</summary>
            <form onSubmit={submit} className="mt-3 flex flex-col gap-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor={inputId} className="text-sm font-semibold">Photos (1–10)</label>
                  <input
                    id={inputId}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    onChange={handlePickFiles}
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

              {previews.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {previews.map((p, idx) => (
                    <li key={p.url} className="relative h-16 w-16 overflow-hidden rounded-xl border border-ink/15">
                      <img src={p.url} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove selected photo"
                        className="absolute right-0.5 top-0.5 rounded-full bg-white/90 p-0.5 text-red-600 shadow"
                      >
                        <X size={11} aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <Input
                label="Caption / milestone note"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Primed armor plates with 3 coats of Plasti Dip!"
              />
              <div className="flex justify-end">
                <Button type="submit" disabled={files.length === 0 || saving}>
                  <Camera size={16} aria-hidden />{' '}
                  {saving ? 'Uploading…' : files.length > 1 ? `Log ${files.length} WIP photos` : 'Log WIP photo'}
                </Button>
              </div>
            </form>
          </details>

          {photos.length === 0 ? (
            <p className="text-center text-sm text-ink/60">No WIP snapshots yet — upload one or more as you craft!</p>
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
        </div>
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
