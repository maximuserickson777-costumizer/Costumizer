'use client'
/* eslint-disable @next/next/no-img-element */

import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronLeft, ChevronRight, Crop, Move, RotateCcw, X, ZoomIn, ZoomOut,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'

export type LightboxImage = {
  url: string
  alt: string
}

export type ImageLightboxProps = {
  open: boolean
  images: LightboxImage[]
  index: number
  onIndexChange: (nextIndex: number) => void
  onClose: () => void
  onFrameCurrent?: (index: number) => void
}

const MIN_ZOOM = 1
const MAX_ZOOM = 4
const PAN_STEP = 90

function clampPan(x: number, y: number, zoom: number): { x: number; y: number } {
  if (zoom <= 1) return { x: 0, y: 0 }
  const maxOffset = Math.round((zoom - 1) * 420)
  return {
    x: Math.max(-maxOffset, Math.min(maxOffset, x)),
    y: Math.max(-maxOffset, Math.min(maxOffset, y)),
  }
}

export function ImageLightbox(props: ImageLightboxProps) {
  if (!props.open || props.images.length === 0 || typeof document === 'undefined') return null
  const safeIndex = ((props.index % props.images.length) + props.images.length) % props.images.length
  return createPortal(<LightboxOverlay {...props} index={safeIndex} />, document.body)
}

function LightboxOverlay({
  images, index, onIndexChange, onClose, onFrameCurrent,
}: Omit<ImageLightboxProps, 'open'>) {
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(null)
  const hasMultiple = images.length > 1
  const current = images[index]

  const resetView = useCallback(() => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }, [])

  const applyZoom = useCallback((nextZoom: number) => {
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(nextZoom * 100) / 100))
    setZoom(clamped)
    setPan((p) => clampPan(p.x, p.y, clamped))
  }, [])

  const stepZoom = useCallback((delta: number) => {
    setZoom((z) => {
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round((z + delta) * 100) / 100))
      setPan((p) => clampPan(p.x, p.y, next))
      return next
    })
  }, [])

  const nudgePan = useCallback((dx: number, dy: number) => {
    setPan((p) => clampPan(p.x + dx, p.y + dy, zoom))
  }, [zoom])

  const go = useCallback((delta: number) => {
    if (!hasMultiple) return
    resetView()
    onIndexChange((index + delta + images.length) % images.length)
  }, [hasMultiple, index, images.length, onIndexChange, resetView])

  // Lock background page scroll while lightbox is open.
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])

  // Non-passive wheel listener so scroll-zoom never scrolls the page behind the lightbox.
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      stepZoom(e.deltaY < 0 ? 0.25 : -0.25)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [stepZoom])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose() }
      else if (e.key === 'ArrowLeft' && !e.shiftKey) { e.preventDefault(); go(-1) }
      else if (e.key === 'ArrowRight' && !e.shiftKey) { e.preventDefault(); go(1) }
      else if (e.key === '+' || e.key === '=') { e.preventDefault(); stepZoom(0.5) }
      else if (e.key === '-') { e.preventDefault(); stepZoom(-0.5) }
      else if (e.key === '0') { e.preventDefault(); resetView() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, go, stepZoom, resetView])

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (zoom <= 1) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    setIsPanning(true)
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y, moved: false }
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = dragRef.current
    if (!d) return
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) d.moved = true
    setPan(clampPan(d.origX + dx, d.origY + dy, zoom))
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    if (dragRef.current) {
      try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* noop */ }
      dragRef.current = null
      setIsPanning(false)
    }
  }

  const panBtnCls = 'flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white transition hover:bg-white/30 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-white'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={current.alt}
      className="fixed inset-0 z-[100] flex flex-col bg-[#1b152d]/72 text-white backdrop-blur-sm"
    >
      {/* Top header bar */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/15 bg-[#1b152d]/80 px-4 py-3 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2.5 text-sm font-semibold">
          {hasMultiple && (
            <span className="shrink-0 rounded-full bg-candy px-3 py-0.5 text-xs font-bold text-ink tabular-nums">
              {index + 1} / {images.length}
            </span>
          )}
          <span className="truncate text-white/95">{current.alt}</span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {onFrameCurrent && (
            <button
              type="button"
              onClick={() => onFrameCurrent(index)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
            >
              <Crop size={14} aria-hidden /> Frame photo
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo viewer"
            className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/30 focus-visible:outline-2 focus-visible:outline-white"
          >
            <X size={16} aria-hidden /> Close
          </button>
        </div>
      </div>

      {/* Fullscreen stage — subtly shows the app behind the frosted backdrop */}
      <div
        ref={stageRef}
        onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-14 py-4"
      >
        {hasMultiple && (
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous photo"
            className="absolute left-3 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-[#1b152d]/85 text-white shadow-xl transition hover:bg-candy hover:text-ink focus-visible:outline-2 focus-visible:outline-white"
          >
            <ChevronLeft size={26} aria-hidden />
          </button>
        )}

        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDoubleClick={() => { if (zoom > 1) resetView(); else applyZoom(2) }}
          className={`flex max-h-full max-w-full select-none items-center justify-center ${
            zoom > 1 ? (isPanning ? 'cursor-grabbing touch-none' : 'cursor-grab touch-none') : 'cursor-zoom-in'
          }`}
        >
          <img
            src={current.url}
            alt={current.alt}
            draggable={false}
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
            className={`max-h-[72vh] max-w-[82vw] rounded-2xl object-contain shadow-2xl ${
              isPanning ? '' : 'transition-transform duration-150 ease-out motion-reduce:transition-none'
            }`}
          />
        </div>

        {hasMultiple && (
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next photo"
            className="absolute right-3 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-[#1b152d]/85 text-white shadow-xl transition hover:bg-candy hover:text-ink focus-visible:outline-2 focus-visible:outline-white"
          >
            <ChevronRight size={26} aria-hidden />
          </button>
        )}
      </div>

      {/* Bottom control dock */}
      <div className="flex shrink-0 flex-col items-center gap-2 border-t border-white/15 bg-[#1b152d]/80 px-4 py-3 backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          {/* Zoom Controls */}
          <div className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5" role="group" aria-label="Zoom controls">
            <button
              type="button"
              onClick={() => stepZoom(-0.5)}
              disabled={zoom <= MIN_ZOOM}
              aria-label="Zoom out"
              className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold text-white hover:bg-white/30 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-white"
            >
              <ZoomOut size={15} aria-hidden /> Out
            </button>
            <input
              type="range"
              aria-label="Zoom level"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.1}
              value={zoom}
              onChange={(e) => applyZoom(Number(e.target.value))}
              className="h-2 w-24 cursor-pointer accent-[var(--color-candy)] sm:w-32"
            />
            <span className="min-w-11 text-center text-xs font-bold tabular-nums">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => stepZoom(0.5)}
              disabled={zoom >= MAX_ZOOM}
              aria-label="Zoom in"
              className="inline-flex items-center gap-1 rounded-full bg-candy px-2.5 py-1 text-xs font-bold text-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-white"
            >
              <ZoomIn size={15} aria-hidden /> In
            </button>
            <button
              type="button"
              onClick={resetView}
              disabled={zoom <= MIN_ZOOM && pan.x === 0 && pan.y === 0}
              aria-label="Reset zoom and position"
              className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/30 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-white"
            >
              <RotateCcw size={13} aria-hidden /> Reset
            </button>
          </div>

          {/* Pan / Move Controls */}
          <div className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5" role="group" aria-label="Move around zoomed image">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold text-white/80">
              <Move size={13} aria-hidden /> Move:
            </span>
            <button type="button" onClick={() => nudgePan(PAN_STEP, 0)} disabled={zoom <= 1} aria-label="Move image left" className={panBtnCls}>
              <ArrowLeft size={15} aria-hidden />
            </button>
            <button type="button" onClick={() => nudgePan(0, PAN_STEP)} disabled={zoom <= 1} aria-label="Move image up" className={panBtnCls}>
              <ArrowUp size={15} aria-hidden />
            </button>
            <button type="button" onClick={() => nudgePan(0, -PAN_STEP)} disabled={zoom <= 1} aria-label="Move image down" className={panBtnCls}>
              <ArrowDown size={15} aria-hidden />
            </button>
            <button type="button" onClick={() => nudgePan(-PAN_STEP, 0)} disabled={zoom <= 1} aria-label="Move image right" className={panBtnCls}>
              <ArrowRight size={15} aria-hidden />
            </button>
          </div>
        </div>

        <p className="text-[11px] text-white/70">
          {zoom > 1
            ? 'Drag directly on the photo or use the Move arrows to pan around.'
            : 'Click Zoom In, scroll, or double-click the photo to zoom in and pan around.'}
        </p>

        {hasMultiple && (
          <div className="flex items-center justify-center gap-2 pt-0.5">
            {images.map((img, i) => (
              <button
                key={`${img.url}-${i}`}
                type="button"
                aria-label={`View photo ${i + 1}`}
                aria-current={i === index}
                onClick={() => { resetView(); onIndexChange(i) }}
                className={`h-2.5 rounded-full transition-all focus-visible:outline-2 focus-visible:outline-white ${i === index ? 'w-7 bg-candy' : 'w-2.5 bg-white/40 hover:bg-white/70'}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
