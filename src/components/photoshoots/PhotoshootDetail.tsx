'use client'
/* eslint-disable @next/next/no-img-element */

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useId, useMemo, useState, type ChangeEvent } from 'react'
import { ImagePlus, Pencil, Star, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ImageLightbox } from '@/components/ui/ImageLightbox'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { refPhotoUrl } from '@/lib/data/photos'
import {
  addPhotoshootPhoto,
  deletePhotoshoot,
  deletePhotoshootPhoto,
  setReferencePhotoshootPhoto,
} from '@/lib/data/photoshoots'
import { formatShootDate, MAX_SHOOT_PHOTOS } from '@/lib/domain/photoshoots'
import type { CosplaySummary, PhotoshootPhoto, PhotoshootWithPhotos } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/client'
import { PhotoshootForm } from './PhotoshootForm'

export type PhotoshootDetailProps = {
  initialShoot: PhotoshootWithPhotos
  cosplays: Pick<CosplaySummary, 'id' | 'character_name' | 'series'>[]
}

export function PhotoshootDetail({ initialShoot, cosplays }: PhotoshootDetailProps) {
  const sb = useMemo(() => createClient(), [])
  const router = useRouter()
  const { toast } = useToast()
  const inputId = useId()

  const [shoot, setShoot] = useState(initialShoot)
  const [uploading, setUploading] = useState(false)
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)

  const remaining = Math.max(0, MAX_SHOOT_PHOTOS - shoot.photos.length)
  const cosplayById = useMemo(() => new Map(cosplays.map((c) => [c.id, c])), [cosplays])
  const linkedCosplay = shoot.cosplay_id ? cosplayById.get(shoot.cosplay_id) : null
  const dateLabel = formatShootDate(shoot.shoot_date)

  async function handleAddPhotos(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (picked.length === 0 || remaining === 0) return
    const toUpload = picked.slice(0, remaining)
    if (picked.length > remaining) {
      toast({ title: `Only uploading ${remaining} photo${remaining === 1 ? '' : 's'} (max ${MAX_SHOOT_PHOTOS})`, emoji: '📸' })
    }
    setUploading(true)
    let pos = shoot.photos.length
    let count = shoot.photos.length
    let added = 0
    for (const file of toUpload) {
      try {
        const created = await addPhotoshootPhoto(sb, shoot.id, file, pos, count)
        setShoot((prev) => ({ ...prev, photos: [...prev.photos, created] }))
        pos += 1
        count += 1
        added += 1
      } catch (err) {
        toast({ title: err instanceof Error && err.message.length < 90 ? err.message : "Couldn't upload that photo", emoji: '🙈' })
      }
    }
    if (added > 0) toast({ title: added === 1 ? 'Photo added!' : `${added} photos added!`, emoji: '📸' })
    setUploading(false)
  }

  async function handleMakeReference(photo: PhotoshootPhoto) {
    const prevPhotos = shoot.photos
    const optimistic = [photo, ...prevPhotos.filter((p) => p.id !== photo.id)].map((p, idx) => ({ ...p, position: idx }))
    setShoot((prev) => ({ ...prev, photos: optimistic }))
    try {
      const saved = await setReferencePhotoshootPhoto(sb, prevPhotos, photo.id)
      setShoot((prev) => ({ ...prev, photos: saved }))
      toast({ title: 'Updated reference photo ★', emoji: '✨' })
    } catch {
      setShoot((prev) => ({ ...prev, photos: prevPhotos }))
      toast({ title: "Couldn't update reference photo", emoji: '🙈' })
    }
  }

  async function handleDeletePhoto(photo: PhotoshootPhoto) {
    const prevPhotos = shoot.photos
    setShoot((prev) => ({ ...prev, photos: prev.photos.filter((p) => p.id !== photo.id) }))
    try {
      await deletePhotoshootPhoto(sb, photo)
    } catch {
      setShoot((prev) => ({ ...prev, photos: prevPhotos }))
      toast({ title: "Couldn't delete that photo", emoji: '🙈' })
    }
  }

  async function handleDeleteShoot() {
    setDeleting(true)
    try {
      await deletePhotoshoot(sb, shoot)
      toast({ title: 'Photoshoot deleted', emoji: '🗑️' })
      router.push('/photoshoots')
    } catch {
      toast({ title: "Couldn't delete photoshoot", emoji: '🙈' })
      setDeleting(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/photoshoots" className="text-sm font-semibold underline">← All photoshoots</Link>
        {linkedCosplay && (
          <Link href={`/cosplays/${linkedCosplay.id}`} className="text-sm font-semibold underline">
            👗 View {linkedCosplay.character_name} cosplay →
          </Link>
        )}
      </div>

      <header className="sticker !transform-none flex flex-col gap-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display break-words text-3xl font-bold">{shoot.title}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink/75">
              {linkedCosplay && <span>👗 {linkedCosplay.character_name}</span>}
              {dateLabel && <span>📅 {dateLabel}</span>}
              {shoot.location && <span>📍 {shoot.location}</span>}
              {shoot.photographer && <span>📷 {shoot.photographer}</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
              <Pencil size={15} aria-hidden /> Edit
            </Button>
            <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={15} aria-hidden /> Delete
            </Button>
          </div>
        </div>
        {shoot.notes && <p className="whitespace-pre-wrap text-sm text-ink/85">{shoot.notes}</p>}
      </header>

      <section aria-labelledby="shoot-photos-h" className="sticker !transform-none flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 id="shoot-photos-h" className="font-display text-2xl font-semibold">Photos</h2>
            <span className="rounded-full bg-lilac/25 px-2.5 py-0.5 text-xs font-bold tabular-nums">
              {shoot.photos.length}/{MAX_SHOOT_PHOTOS}
            </span>
          </div>
          <label
            htmlFor={inputId}
            className={`font-display inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
              remaining === 0 || uploading
                ? 'pointer-events-none bg-ink/10 text-ink/45'
                : 'bg-candy/40 hover:bg-candy/65'
            }`}
          >
            <ImagePlus size={14} aria-hidden />
            {uploading ? 'Uploading…' : remaining === 0 ? `Max ${MAX_SHOOT_PHOTOS} reached` : 'Add photo'}
          </label>
          <input
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            disabled={remaining === 0 || uploading}
            onChange={handleAddPhotos}
            className="sr-only"
          />
        </div>
        <p className="text-xs text-ink/65">
          The first photo (<strong>★ Reference</strong>) is used as the cover thumbnail on your Photoshoots tab and cosplay page.
        </p>

        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {shoot.photos.map((photo, idx) => {
            const url = refPhotoUrl(sb, photo.storage_path)
            const isRef = idx === 0
            return (
              <li
                key={photo.id}
                className={`group relative aspect-[4/5] overflow-hidden rounded-2xl border-2 bg-white ${
                  isRef ? 'border-candy ring-2 ring-candy/30' : 'border-ink/10'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  aria-label={`View photo ${idx + 1}`}
                  className="block h-full w-full cursor-zoom-in"
                >
                  <img src={url} alt={`${shoot.title} photo ${idx + 1}`} className="h-full w-full object-cover" />
                </button>
                {isRef ? (
                  <span className="absolute left-2 top-2 rounded-full bg-candy px-2 py-0.5 text-[11px] font-bold text-ink shadow">
                    ★ Reference
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleMakeReference(photo)}
                    title="Set as reference photo"
                    className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold text-ink shadow hover:bg-butter"
                  >
                    <Star size={11} aria-hidden /> Make ref
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleDeletePhoto(photo)}
                  aria-label={`Delete photo ${idx + 1}`}
                  className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 text-red-600 shadow hover:bg-red-100"
                >
                  <Trash2 size={14} aria-hidden />
                </button>
              </li>
            )
          })}
          {remaining > 0 && !uploading && (
            <li>
              <label
                htmlFor={inputId}
                className="flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-ink/20 bg-white/60 text-center text-xs font-semibold text-ink/70 transition hover:border-candy hover:bg-candy/10 hover:text-ink"
              >
                <ImagePlus size={24} aria-hidden />
                <span>Add photo</span>
                <span className="text-[10px] text-ink/50">{remaining} left</span>
              </label>
            </li>
          )}
        </ul>
      </section>

      <ImageLightbox
        open={lightboxIdx !== null}
        images={shoot.photos.map((p, idx) => ({ url: refPhotoUrl(sb, p.storage_path), alt: `${shoot.title} — Photo ${idx + 1}` }))}
        index={lightboxIdx ?? 0}
        onIndexChange={setLightboxIdx}
        onClose={() => setLightboxIdx(null)}
      />

      <Modal open={editing} onClose={() => setEditing(false)} title="Edit photoshoot ✏️">
        <PhotoshootForm
          cosplays={cosplays}
          initial={shoot}
          onCancel={() => setEditing(false)}
          onSaved={(updated) => {
            const c = updated.cosplay_id ? cosplayById.get(updated.cosplay_id) : null
            setShoot((prev) => ({
              ...prev,
              ...updated,
              cosplay_name: c?.character_name ?? null,
              cosplay_series: c?.series ?? null,
            }))
            setEditing(false)
            toast({ title: 'Photoshoot updated!', emoji: '💾' })
          }}
        />
      </Modal>

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this photoshoot?">
        <p className="mb-4 text-sm">This removes the photoshoot and its photos. Your cosplay stays untouched.</p>
        <div className="flex gap-3">
          <Button variant="danger" disabled={deleting} onClick={() => void handleDeleteShoot()}>
            {deleting ? 'Deleting…' : 'Delete photoshoot'}
          </Button>
          <Button variant="ghost" disabled={deleting} onClick={() => setConfirmDelete(false)}>Keep it</Button>
        </div>
      </Modal>
    </div>
  )
}
