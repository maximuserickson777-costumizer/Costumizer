import type { CSSProperties } from 'react'
import type { ImageFrame } from './types'

export const DEFAULT_FRAME: ImageFrame = { x: 50, y: 50, zoom: 1 }
export const MIN_FRAME_ZOOM = 1
export const MAX_FRAME_ZOOM = 3

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

export function normalizeFrame(frame: Partial<ImageFrame> | null | undefined): ImageFrame {
  if (!frame) return { ...DEFAULT_FRAME }
  const x = typeof frame.x === 'number' && Number.isFinite(frame.x) ? clamp(Math.round(frame.x * 10) / 10, 0, 100) : 50
  const y = typeof frame.y === 'number' && Number.isFinite(frame.y) ? clamp(Math.round(frame.y * 10) / 10, 0, 100) : 50
  const zoom = typeof frame.zoom === 'number' && Number.isFinite(frame.zoom)
    ? clamp(Math.round(frame.zoom * 100) / 100, MIN_FRAME_ZOOM, MAX_FRAME_ZOOM)
    : 1
  return { x, y, zoom }
}

/**
 * Non-destructive CSS framing for any object-cover image inside a square, circle, or card banner.
 * Scaling around (x%, y%) guarantees zero blank edges in every aspect ratio.
 */
export function frameImageStyle(frame: Partial<ImageFrame> | null | undefined): CSSProperties | undefined {
  if (!frame) return undefined
  const f = normalizeFrame(frame)
  const pos = `${f.x}% ${f.y}%`
  return {
    objectPosition: pos,
    transformOrigin: pos,
    transform: f.zoom > 1 ? `scale(${f.zoom})` : undefined,
  }
}
