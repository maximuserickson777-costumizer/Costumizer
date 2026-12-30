'use client'
/* eslint-disable @next/next/no-img-element */

import {
  closestCenter, DndContext, KeyboardSensor, MouseSensor, TouchSensor,
  useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core'
import { rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Crop, GripVertical, ImagePlus, Trash2, Upload } from 'lucide-react'
import { useId, useMemo, useState, type ChangeEvent, type DragEvent } from 'react'
import { ImageFrameModal } from '@/components/ui/ImageFrameModal'
import { ImageLightbox } from '@/components/ui/ImageLightbox'
import { MAX_REF_PHOTOS, photosLabel, reorderPhotoList } from '@/lib/data/photo-helpers'
import { frameImageStyle } from '@/lib/domain/image-frame'
import type { ImageFrame, RefPhoto } from '@/lib/domain/types'

export type ReferencePhotosProps<T extends RefPhoto> = {
  ownerLabel: string
  photos: T[]
  getUrl: (photo: T) => string
  onAdd: (files: File[]) => Promise<void>
  onDelete: (photo: T) => Promise<void> | void
  onReorder: (next: T[], updates: { id: string; position: number }[]) => Promise<void> | void
  onUpdateFrame: (photo: T, frame: ImageFrame) => Promise<void> | void
  variant: 'section' | 'compact'
  defaultOpen?: boolean
}

export function ReferencePhotos<T extends RefPhoto>({
  ownerLabel, photos, getUrl, onAdd, onDelete, onReorder, onUpdateFrame, variant, defaultOpen = false,
}: ReferencePhotosProps<T>) {
  const panelId = useId()
  const inputId = useId()
  const dndId = useId()
  const [open, setOpen] = useState(defaultOpen)
  const [uploading, setUploading] = useState(false)
  const [fileDragOver, setFileDragOver] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const [framingPhoto, setFramingPhoto] = useState<T | null>(null)
  const [savingFrame, setSavingFrame] = useState(false)

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const remaining = Math.max(0, MAX_REF_PHOTOS - photos.length)
  const isSection = variant === 'section'

  const lightboxImages = useMemo(
    () => photos.map((p, idx) => ({ url: getUrl(p), alt: `${ownerLabel} — Reference photo ${idx + 1}` })),
    [photos, getUrl, ownerLabel],
  )

  async function uploadFiles(picked: File[]) {
    if (picked.length === 0) return
    setOpen(true)
    setUploading(true)
    try {
      await onAdd(picked)
    } finally {
      setUploading(false)
    }
  }

  async function handleFiles(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = ''
    await uploadFiles(picked)
  }

  function handleFileDragOver(e: DragEvent) {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    e.stopPropagation()
    if (!fileDragOver) setFileDragOver(true)
  }

  function handleFileDragLeave(e: DragEvent) {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setFileDragOver(false)
    }
  }

  function handleFileDrop(e: DragEvent) {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    e.stopPropagation()
    setFileDragOver(false)
    const dropped = Array.from(e.dataTransfer.files)
    void uploadFiles(dropped)
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const result = reorderPhotoList(photos, String(active.id), String(over.id))
    if (result) void onReorder(result.next, result.updates)
  }

  async function handleSaveFrame(frame: ImageFrame) {
    if (!framingPhoto) return
    setSavingFrame(true)
    try {
      await onUpdateFrame(framingPhoto, frame)
      setFramingPhoto(null)
    } finally {
      setSavingFrame(false)
    }
  }

  const addButton = (size: 'sm' | 'xs' = 'sm') => (
    <label
      htmlFor={inputId}
      onClick={(e) => e.stopPropagation()}
      className={`font-display inline-flex cursor-pointer items-center gap-1 rounded-full font-semibold transition motion-reduce:transition-none focus-within:outline-2 focus-within:outline-ink ${
        size === 'sm' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-[11px]'
      } ${
        remaining === 0 || uploading
          ? 'pointer-events-none bg-ink/10 text-ink/45'
          : 'bg-candy/35 hover:bg-candy/60'
      }`}
    >
      <ImagePlus size={size === 'sm' ? 14 : 12} aria-hidden />
      {uploading ? 'Uploading…' : remaining === 0 ? `Max ${MAX_REF_PHOTOS}` : 'Add photo'}
    </label>
  )

  const content = (
    <div id={panelId} className={isSection ? 'mt-4 flex flex-col gap-3' : 'mt-1.5 flex flex-col gap-2 rounded-2xl bg-lilac/10 p-2.5'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink/65">
          {photos.length === 0
            ? `Drag & drop or click Add photo (up to ${MAX_REF_PHOTOS} reference photos, 10 MB max each).`
            : `${photos.length} of ${MAX_REF_PHOTOS} photos · Drag files here to add, or drag tiles to reorder`}
        </p>
        {addButton('sm')}
      </div>

      {fileDragOver && remaining > 0 && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-candy bg-candy/10 p-4 text-sm font-semibold text-ink">
          <Upload size={16} aria-hidden /> Drop photos to add ({remaining} slot{remaining === 1 ? '' : 's'} left)
        </div>
      )}

      {photos.length > 0 && (
        <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={photos.map((p) => p.id)} strategy={rectSortingStrategy}>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {photos.map((photo, index) => {
                const url = getUrl(photo)
                return (
                  <PhotoTile
                    key={photo.id}
                    photo={photo}
                    url={url}
                    index={index}
                    ownerLabel={ownerLabel}
                    onPreview={() => setLightboxIndex(index)}
                    onFrame={() => setFramingPhoto(photo)}
                    onDelete={() => onDelete(photo)}
                  />
                )
              })}
              {remaining > 0 && !uploading && (
                <li>
                  <label
                    htmlFor={inputId}
                    className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-ink/20 bg-white/60 text-center text-xs font-semibold text-ink/70 transition hover:border-candy hover:bg-candy/10 hover:text-ink"
                  >
                    <ImagePlus size={22} aria-hidden />
                    <span>Add photo</span>
                  </label>
                </li>
              )}
            </ul>
          </SortableContext>
        </DndContext>
      )}
    </div>
  )

  return (
    <>
      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
        disabled={remaining === 0 || uploading}
        onChange={handleFiles}
        className="sr-only"
      />
      {isSection ? (
        <section
          aria-label={`${ownerLabel} reference photos`}
          onDragOver={handleFileDragOver}
          onDragEnter={handleFileDragOver}
          onDragLeave={handleFileDragLeave}
          onDrop={handleFileDrop}
          className={`sticker !transform-none p-5 transition ${fileDragOver ? '!border-candy ring-4 ring-candy/25' : ''}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => setOpen((o) => !o)}
              className="flex flex-1 items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <span className="font-display flex items-center gap-2 text-2xl font-semibold">
                <span aria-hidden="true" className={`inline-block text-lg transition-transform motion-reduce:transition-none ${open ? '' : '-rotate-90'}`}>▾</span>
                Reference photos
              </span>
              <span className="rounded-full bg-lilac/25 px-2.5 py-0.5 text-xs font-bold tabular-nums">
                {photos.length}/{MAX_REF_PHOTOS}
              </span>
            </button>
            {addButton('sm')}
          </div>
          {!open && fileDragOver && remaining > 0 && (
            <p className="mt-2 rounded-xl border-2 border-dashed border-candy bg-candy/10 px-3 py-2 text-center text-xs font-semibold">
              Drop photos here to upload ({remaining} slot{remaining === 1 ? '' : 's'} left)
            </p>
          )}
          {open && content}
        </section>
      ) : (
        <div
          onDragOver={handleFileDragOver}
          onDragEnter={handleFileDragOver}
          onDragLeave={handleFileDragLeave}
          onDrop={handleFileDrop}
          className={`w-full rounded-xl transition ${fileDragOver ? 'bg-candy/10 ring-2 ring-candy' : ''}`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => setOpen((o) => !o)}
              className="rounded-full px-2 py-0.5 text-xs font-semibold text-ink/70 hover:bg-lilac/20 focus-visible:outline-2 focus-visible:outline-ink"
            >
              <span aria-hidden="true" className={`inline-block transition-transform motion-reduce:transition-none ${open ? '' : '-rotate-90'}`}>▾</span>{' '}
              {photosLabel(photos.length)}
            </button>
            {addButton('xs')}
          </div>
          {open && content}
        </div>
      )}

      <ImageLightbox
        open={lightboxIndex !== null}
        images={lightboxImages}
        index={lightboxIndex ?? 0}
        onIndexChange={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onFrameCurrent={(idx) => {
          const target = photos[idx]
          if (target) {
            setLightboxIndex(null)
            setFramingPhoto(target)
          }
        }}
      />

      <ImageFrameModal
        open={!!framingPhoto}
        src={framingPhoto ? getUrl(framingPhoto) : null}
        title={`Frame reference photo — ${ownerLabel}`}
        initialFrame={framingPhoto?.frame}
        saving={savingFrame}
        onSave={handleSaveFrame}
        onClose={() => setFramingPhoto(null)}
      />
    </>
  )
}

function PhotoTile<T extends RefPhoto>({
  photo, url, index, ownerLabel, onPreview, onFrame, onDelete,
}: {
  photo: T
  url: string
  index: number
  ownerLabel: string
  onPreview: () => void
  onFrame: () => void
  onDelete: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: photo.id })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`group relative aspect-square overflow-hidden rounded-2xl border-2 border-ink/10 bg-white ${isDragging ? 'z-20 opacity-50 shadow-lg' : ''}`}
    >
      <button
        type="button"
        onClick={onPreview}
        aria-label={`View reference photo ${index + 1} for ${ownerLabel}`}
        className="block h-full w-full cursor-zoom-in focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
      >
        <img
          src={url}
          alt={`${ownerLabel} reference ${index + 1}`}
          style={frameImageStyle(photo.frame)}
          className="h-full w-full object-cover"
        />
      </button>
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Reorder reference photo ${index + 1} for ${ownerLabel}`}
        onPointerDown={(e) => { e.stopPropagation(); listeners?.onPointerDown?.(e) }}
        onMouseDown={(e) => { e.stopPropagation(); listeners?.onMouseDown?.(e) }}
        onTouchStart={(e) => { e.stopPropagation(); listeners?.onTouchStart?.(e) }}
        className="absolute left-1.5 top-1.5 flex h-7 w-7 cursor-grab touch-none items-center justify-center rounded-full bg-white/90 text-ink shadow hover:bg-white active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-ink"
      >
        <GripVertical size={14} aria-hidden />
      </button>
      <div className="absolute right-1.5 top-1.5 flex items-center gap-1">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onFrame() }}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label={`Frame reference photo ${index + 1} for ${ownerLabel}`}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-ink shadow hover:bg-lilac/30 focus-visible:outline-2 focus-visible:outline-ink"
        >
          <Crop size={13} aria-hidden />
        </button>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onDelete() }}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label={`Delete reference photo ${index + 1} for ${ownerLabel}`}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-red-600 shadow hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-ink"
        >
          <Trash2 size={14} aria-hidden />
        </button>
      </div>
    </li>
  )
}
