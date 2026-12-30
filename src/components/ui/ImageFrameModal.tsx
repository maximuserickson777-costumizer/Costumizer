'use client'
/* eslint-disable @next/next/no-img-element */

import { Move, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { useRef, useState, type PointerEvent } from 'react'
import { Button } from './Button'
import { Modal } from './Modal'
import { DEFAULT_FRAME, frameImageStyle, MAX_FRAME_ZOOM, MIN_FRAME_ZOOM, normalizeFrame } from '@/lib/domain/image-frame'
import type { ImageFrame } from '@/lib/domain/types'

export type ImageFrameModalProps = {
  open: boolean
  src: string | null
  title?: string
  initialFrame?: ImageFrame | null
  confirmLabel?: string
  saving?: boolean
  onSave: (frame: ImageFrame) => Promise<void> | void
  onClose: () => void
}

export function ImageFrameModal(props: ImageFrameModalProps) {
  return (
    <Modal open={props.open && !!props.src} onClose={() => !props.saving && props.onClose()} title={props.title ?? 'Frame photo'}>
      {props.open && props.src && (
        <FrameEditor
          key={`${props.src}-${props.initialFrame?.x ?? 50}-${props.initialFrame?.y ?? 50}-${props.initialFrame?.zoom ?? 1}`}
          src={props.src}
          initialFrame={props.initialFrame}
          confirmLabel={props.confirmLabel}
          saving={props.saving}
          onSave={props.onSave}
          onClose={props.onClose}
        />
      )}
    </Modal>
  )
}

function FrameEditor({
  src, initialFrame, confirmLabel = 'Save framing', saving = false, onSave, onClose,
}: {
  src: string
  initialFrame?: ImageFrame | null
  confirmLabel?: string
  saving?: boolean
  onSave: (frame: ImageFrame) => Promise<void> | void
  onClose: () => void
}) {
  const [frame, setFrame] = useState<ImageFrame>(() => normalizeFrame(initialFrame))
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number; size: number } | null>(null)

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    const rect = e.currentTarget.getBoundingClientRect()
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: frame.x,
      origY: frame.y,
      size: Math.max(rect.width, rect.height, 120),
    }
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = dragRef.current
    if (!d) return
    // Dragging right pulls the image right -> object-position X decreases.
    const sensitivity = 100 / (d.size * 0.85)
    const dx = (e.clientX - d.startX) * sensitivity
    const dy = (e.clientY - d.startY) * sensitivity
    setFrame((cur) => normalizeFrame({ ...cur, x: d.origX - dx, y: d.origY - dy }))
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    if (dragRef.current) {
      try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* noop */ }
      dragRef.current = null
    }
  }

  const style = frameImageStyle(frame)

  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-center gap-1.5 text-sm text-ink/70">
        <Move size={15} aria-hidden /> Drag either preview to reposition, and adjust zoom to see how it looks in both shapes.
      </p>

      <div className="grid grid-cols-2 items-center justify-items-center gap-4 rounded-2xl bg-lilac/15 p-4">
        <div className="flex flex-col items-center gap-2">
          <div
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className="relative h-40 w-40 cursor-grab touch-none select-none overflow-hidden rounded-2xl border-2 border-ink/20 bg-white shadow active:cursor-grabbing sm:h-44 sm:w-44"
            aria-label="Square preview — drag to reposition"
          >
            <img src={src} alt="Square crop preview" draggable={false} style={style} className="pointer-events-none h-full w-full object-cover" />
          </div>
          <span className="text-xs font-semibold text-ink/70">Square view</span>
        </div>

        <div className="flex flex-col items-center gap-2">
          <div
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className="relative h-40 w-40 cursor-grab touch-none select-none overflow-hidden rounded-full border-2 border-ink/20 bg-white shadow active:cursor-grabbing sm:h-44 sm:w-44"
            aria-label="Circle preview — drag to reposition"
          >
            <img src={src} alt="Circle crop preview" draggable={false} style={style} className="pointer-events-none h-full w-full object-cover" />
          </div>
          <span className="text-xs font-semibold text-ink/70">Circle view</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => setFrame((f) => normalizeFrame({ ...f, zoom: f.zoom - 0.15 }))}
          className="rounded-full p-1.5 hover:bg-lilac/25 focus-visible:outline-2 focus-visible:outline-ink"
        >
          <ZoomOut size={16} aria-hidden />
        </button>
        <input
          type="range"
          aria-label="Photo zoom"
          min={MIN_FRAME_ZOOM}
          max={MAX_FRAME_ZOOM}
          step={0.05}
          value={frame.zoom}
          onChange={(e) => setFrame((f) => normalizeFrame({ ...f, zoom: Number(e.target.value) }))}
          className="h-2 flex-1 cursor-pointer accent-[var(--color-candy)]"
        />
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => setFrame((f) => normalizeFrame({ ...f, zoom: f.zoom + 0.15 }))}
          className="rounded-full p-1.5 hover:bg-lilac/25 focus-visible:outline-2 focus-visible:outline-ink"
        >
          <ZoomIn size={16} aria-hidden />
        </button>
        <span className="w-11 text-right text-xs font-bold tabular-nums text-ink/70">{Math.round(frame.zoom * 100)}%</span>
        <button
          type="button"
          onClick={() => setFrame({ ...DEFAULT_FRAME })}
          aria-label="Reset framing"
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold hover:bg-lilac/25 focus-visible:outline-2 focus-visible:outline-ink"
        >
          <RotateCcw size={13} aria-hidden /> Reset
        </button>
      </div>

      <div className="flex gap-3">
        <Button onClick={() => void onSave(normalizeFrame(frame))} disabled={saving}>
          {saving ? 'Saving…' : confirmLabel}
        </Button>
        <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
      </div>
    </div>
  )
}
