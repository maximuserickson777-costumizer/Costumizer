'use client'
/* eslint-disable @next/next/no-img-element */

import { Crop, Upload } from 'lucide-react'
import { useEffect, useId, useMemo, useState, type DragEvent } from 'react'
import { ImageFrameModal } from '@/components/ui/ImageFrameModal'
import { validateCoverFile } from '@/lib/data/cosplay-helpers'
import { DEFAULT_FRAME, frameImageStyle } from '@/lib/domain/image-frame'
import type { ImageFrame } from '@/lib/domain/types'

export function CoverUpload({
  file,
  frame,
  onChange,
  onFrameChange,
  name,
}: {
  file: File | null
  frame: ImageFrame
  onChange: (f: File | null) => void
  onFrameChange: (frame: ImageFrame) => void
  name: string
}) {
  const id = useId()
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [framing, setFraming] = useState(false)
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])

  useEffect(() => {
    return () => { if (preview) URL.revokeObjectURL(preview) }
  }, [preview])

  function pickFile(f: File | null) {
    if (!f) { setError(null); onChange(null); onFrameChange({ ...DEFAULT_FRAME }); return }
    const problem = validateCoverFile(f)
    if (problem) { setError(problem); return }
    setError(null)
    onChange(f)
    onFrameChange({ ...DEFAULT_FRAME })
    setFraming(true)
  }

  function onDragOver(e: DragEvent<HTMLDivElement>) {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    setDragging(true)
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    setDragging(false)
    const dropped = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('image/')) ?? e.dataTransfer.files[0] ?? null
    pickFile(dropped)
  }

  const style = frameImageStyle(frame)

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold">Cover picture</label>
      <div
        onDragOver={onDragOver}
        onDragEnter={onDragOver}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false) }}
        onDrop={onDrop}
        className={`flex flex-wrap items-center gap-4 rounded-2xl border-2 border-dashed p-4 transition ${
          dragging ? 'border-candy bg-candy/10' : 'border-ink/20 bg-lilac/10'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-ink/15 bg-white">
            {preview ? (
              <img src={preview} alt={`Square preview of ${name || 'cosplay'} cover`} style={style} className="h-full w-full object-cover" />
            ) : (
              <span aria-hidden="true" className="flex h-full w-full items-center justify-center text-2xl">📸</span>
            )}
          </div>
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-ink/15 bg-white">
            {preview ? (
              <img src={preview} alt={`Circle preview of ${name || 'cosplay'} cover`} style={style} className="h-full w-full object-cover" />
            ) : (
              <span aria-hidden="true" className="flex h-full w-full items-center justify-center text-2xl">🫧</span>
            )}
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor={id}
              className="font-display inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-lilac/40 px-4 py-2 text-sm font-semibold hover:bg-lilac/60 focus-within:outline-2 focus-within:outline-ink"
            >
              <Upload size={15} aria-hidden /> {file ? 'Change picture' : 'Choose or drop picture'}
            </label>
            <input
              id={id}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              onChange={(e) => {
                pickFile(e.target.files?.[0] ?? null)
                e.target.value = ''
              }}
            />
            {preview && (
              <button
                type="button"
                onClick={() => setFraming(true)}
                className="font-display inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-semibold shadow-sm hover:bg-lilac/20 focus-visible:outline-2 focus-visible:outline-ink"
              >
                <Crop size={14} aria-hidden /> Frame photo
              </button>
            )}
          </div>
          <p className="text-xs text-ink/60">Drag &amp; drop or choose an image (JPG, PNG, WebP, GIF up to 10 MB).</p>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        </div>
      </div>

      <ImageFrameModal
        open={framing}
        src={preview}
        title="Frame cover photo"
        initialFrame={frame}
        confirmLabel="Use this framing"
        onSave={(next) => { onFrameChange(next); setFraming(false) }}
        onClose={() => setFraming(false)}
      />
    </div>
  )
}
