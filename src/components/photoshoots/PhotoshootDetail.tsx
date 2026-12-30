'use client'
/* eslint-disable @next/next/no-img-element */

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  closestCenter, DndContext, KeyboardSensor, MouseSensor, TouchSensor,
  useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core'
import { rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useId, useMemo, useState, type ChangeEvent } from 'react'
import { Crop, GripVertical, ImagePlus, Pencil, Star, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ImageFrameModal } from '@/components/ui/ImageFrameModal'
import { ImageLightbox } from '@/components/ui/ImageLightbox'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { reorderPhotoList } from '@/lib/data/photo-helpers'
import { refPhotoUrl } from '@/lib/data/photos'
import {
  addPhotoshootPhoto,
  deletePhotoshoot,
  deletePhotoshootPhoto,
  reorderPhotoshootPhotos,
  setCoverPhotoshootPhoto,
  updatePhotoshoot,
  updatePhotoshootPhotoFrame,
} from '@/lib/data/photoshoots'
import { frameImageStyle } from '@/lib/domain/image-frame'
import { effectivePhotoshootStatus, formatShootDate, MAX_SHOOT_PHOTOS } from '@/lib/domain/photoshoots'
import type { CosplaySummary, ImageFrame, PhotoshootPhoto, PhotoshootWithPhotos } from '@/lib/domain/types'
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
  const dndId = useId()

  const [shoot, setShoot] = useState(initialShoot)
  const [uploading, setUploading] = useState(false)
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)
  const [framingPhoto, setFramingPhoto] = useState<PhotoshootPhoto | null>(null)
  const [savingFrame, setSavingFrame] = useState(false)

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const remaining = Math.max(0, MAX_SHOOT_PHOTOS - shoot.photos.length)
  const cosplayById = useMemo(() => new Map(cosplays.map((c) => [c.id, c])), [cosplays])
  const linkedCosplay = shoot.cosplay_id ? cosplayById.get(shoot.cosplay_id) : null
  const dateLabel = formatShootDate(shoot.shoot_date)
  const status = effectivePhotoshootStatus(shoot)

  async function toggleStatus() {
    const next = status === 'planned' ? 'completed' : 'planned'
    const prev = shoot
    setShoot({ ...shoot, status: next })
    try {
      const saved = await updatePhotoshoot(sb, shoot.id, { status: next })
      setShoot((cur) => ({ ...cur, ...saved, status: next }))
      toast({ title: next === 'completed' ? 'Marked completed! 📸' : 'Moved back to Planned 🗓️', emoji: '✨' })
    } catch {
      setShoot(prev)
      toast({ title: "Couldn't update photoshoot status", emoji: '🙈' })
    }
  }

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

  async function handleMakeCover(photo: PhotoshootPhoto) {
    const prevPhotos = shoot.photos
    const optimistic = [photo, ...prevPhotos.filter((p) => p.id !== photo.id)].map((p, idx) => ({ ...p, position: idx }))
    setShoot((prev) => ({ ...prev, photos: optimistic }))
    try {
      const saved = await setCoverPhotoshootPhoto(sb, prevPhotos, photo.id)
      setShoot((prev) => ({ ...prev, photos: saved }))
      toast({ title: 'Updated cover photo ★', emoji: '✨' })
    } catch {
      setShoot((prev) => ({ ...prev, photos: prevPhotos }))
      toast({ title: "Couldn't update cover photo", emoji: '🙈' })
    }
  }

  async function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const result = reorderPhotoList(shoot.photos, String(active.id), String(over.id))
    if (!result) return
    const prevPhotos = shoot.photos
    setShoot((prev) => ({ ...prev, photos: result.next }))
    try {
      await reorderPhotoshootPhotos(sb, result.updates)
    } catch {
      setShoot((prev) => ({ ...prev, photos: prevPhotos }))
      toast({ title: "Couldn't save photo order", emoji: '🙈' })
    }
  }

  async function handleSaveFrame(frame: ImageFrame) {
    if (!framingPhoto) return
    setSavingFrame(true)
    const prevPhotos = shoot.photos
    setShoot((prev) => ({
      ...prev,
      photos: prev.photos.map((p) => (p.id === framingPhoto.id ? { ...p, frame } : p)),
    }))
    try {
      const saved = await updatePhotoshootPhotoFrame(sb, framingPhoto.id, frame)
      setShoot((prev) => ({
        ...prev,
        photos: prev.photos.map((p) => (p.id === saved.id ? saved : p)),
      }))
      setFramingPhoto(null)
      toast({ title: 'Photo framing saved!', emoji: '🖼️' })
    } catch {
      setShoot((prev) => ({ ...prev, photos: prevPhotos }))
      toast({ title: "Couldn't save photo framing", emoji: '🙈' })
    } finally {
      setSavingFrame(false)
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
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display break-words text-3xl font-bold">{shoot.title}</h1>
              <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${status === 'planned' ? 'bg-butter' : 'bg-mint/70'}`}>
                {status === 'planned' ? '🗓️ Planned' : '📸 Completed'}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink/75">
              {linkedCosplay && <span>👗 {linkedCosplay.character_name}</span>}
              {dateLabel && <span>📅 {dateLabel}</span>}
              {shoot.location && <span>📍 {shoot.location}</span>}
              {shoot.photographer && <span>📷 {shoot.photographer}</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => void toggleStatus()}>
              {status === 'planned' ? 'Mark completed 📸' : 'Move to Planned 🗓️'}
            </Button>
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
          The first photo (<strong>★ Cover photo</strong>) is shown on the Photoshoots tab and your cosplay page. Drag handles to reorder, or click the crop icon to frame &amp; resize!
        </p>

        <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={shoot.photos.map((p) => p.id)} strategy={rectSortingStrategy}>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {shoot.photos.map((photo, idx) => (
                <SortableShootTile
                  key={photo.id}
                  photo={photo}
                  url={refPhotoUrl(sb, photo.storage_path)}
                  index={idx}
                  title={shoot.title}
                  onPreview={() => setLightboxIdx(idx)}
                  onFrame={() => setFramingPhoto(photo)}
                  onMakeCover={() => void handleMakeCover(photo)}
                  onDelete={() => void handleDeletePhoto(photo)}
                />
              ))}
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
          </SortableContext>
        </DndContext>
      </section>

      <ImageLightbox
        open={lightboxIdx !== null}
        images={shoot.photos.map((p, idx) => ({ url: refPhotoUrl(sb, p.storage_path), alt: `${shoot.title} — Photo ${idx + 1}` }))}
        index={lightboxIdx ?? 0}
        onIndexChange={setLightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onFrameCurrent={(idx) => {
          const target = shoot.photos[idx]
          if (target) {
            setLightboxIdx(null)
            setFramingPhoto(target)
          }
        }}
      />

      <ImageFrameModal
        open={!!framingPhoto}
        src={framingPhoto ? refPhotoUrl(sb, framingPhoto.storage_path) : null}
        title={`Frame & resize photo — ${shoot.title}`}
        initialFrame={framingPhoto?.frame}
        saving={savingFrame}
        onSave={handleSaveFrame}
        onClose={() => setFramingPhoto(null)}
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

function SortableShootTile({
  photo,
  url,
  index,
  title,
  onPreview,
  onFrame,
  onMakeCover,
  onDelete,
}: {
  photo: PhotoshootPhoto
  url: string
  index: number
  title: string
  onPreview: () => void
  onFrame: () => void
  onMakeCover: () => void
  onDelete: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: photo.id })
  const isCover = index === 0

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`group relative aspect-[4/5] overflow-hidden rounded-2xl border-2 bg-white ${
        isCover ? 'border-candy ring-2 ring-candy/30' : 'border-ink/10'
      } ${isDragging ? 'z-20 opacity-50 shadow-lg' : ''}`}
    >
      <button
        type="button"
        onClick={onPreview}
        aria-label={`View photo ${index + 1}`}
        className="block h-full w-full cursor-zoom-in"
      >
        <img src={url} alt={`${title} photo ${index + 1}`} style={frameImageStyle(photo.frame)} className="h-full w-full object-cover" />
      </button>
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Reorder photo ${index + 1}`}
        onPointerDown={(e) => { e.stopPropagation(); listeners?.onPointerDown?.(e) }}
        onMouseDown={(e) => { e.stopPropagation(); listeners?.onMouseDown?.(e) }}
        onTouchStart={(e) => { e.stopPropagation(); listeners?.onTouchStart?.(e) }}
        className="absolute left-1.5 top-1.5 flex h-7 w-7 cursor-grab touch-none items-center justify-center rounded-full bg-white/90 text-ink shadow hover:bg-white active:cursor-grabbing"
      >
        <GripVertical size={14} aria-hidden />
      </button>
      <div className="absolute right-1.5 top-1.5 flex items-center gap-1">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onFrame() }}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label={`Frame & resize photo ${index + 1}`}
          title="Frame & resize"
          className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-ink shadow hover:bg-lilac/30"
        >
          <Crop size={13} aria-hidden />
        </button>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onDelete() }}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label={`Delete photo ${index + 1}`}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-red-600 shadow hover:bg-red-100"
        >
          <Trash2 size={14} aria-hidden />
        </button>
      </div>
      {isCover ? (
        <span className="absolute bottom-2 left-2 rounded-full bg-candy px-2.5 py-0.5 text-[11px] font-bold text-ink shadow">
          ★ Cover photo
        </span>
      ) : (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onMakeCover() }}
          onPointerDown={(e) => e.stopPropagation()}
          title="Set as cover photo"
          className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-bold text-ink shadow hover:bg-butter"
        >
          <Star size={11} aria-hidden /> Make cover
        </button>
      )}
    </li>
  )
}
