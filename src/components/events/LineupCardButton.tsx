'use client'
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Camera, Download, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { formatEventDates } from '@/lib/domain/events'
import { normalizeFrame } from '@/lib/domain/image-frame'
import { formatMinutes, minutesSpent, progressPercent } from '@/lib/domain/progress'
import type { ConEvent, CosplaySummary, ImageFrame } from '@/lib/domain/types'

type CardTheme = 'wrapped' | 'pastel' | 'editorial'
type CardMode = 'before' | 'after'
type AfterLayout = 'split' | 'worn_only'

const THEMES: Record<CardTheme, {
  label: string
  emoji: string
  bg: [string, string, string]
  cardBg: string
  ink: string
  muted: string
  accent1: string
  accent2: string
  accent3: string
  pillBg: string
  pillText: string
  stripeAlpha: number
}> = {
  wrapped: {
    label: 'Wrapped Neon',
    emoji: '🌈',
    bg: ['#0d0622', '#260d4d', '#111d42'],
    cardBg: '#1c1238',
    ink: '#ffffff',
    muted: 'rgba(243,236,255,0.74)',
    accent1: '#ff52c6',
    accent2: '#55f2c8',
    accent3: '#ffd859',
    pillBg: '#ff52c6',
    pillText: '#140829',
    stripeAlpha: 0.22,
  },
  pastel: {
    label: 'Holo Pastel',
    emoji: '✨',
    bg: ['#ffe0f2', '#e8ddff', '#d6f2ff'],
    cardBg: '#ffffff',
    ink: '#3b2f5c',
    muted: 'rgba(59,47,92,0.7)',
    accent1: '#ff8fc7',
    accent2: '#b8a4ff',
    accent3: '#ffe08f',
    pillBg: '#ffe08f',
    pillText: '#3b2f5c',
    stripeAlpha: 0.35,
  },
  editorial: {
    label: 'Con Poster',
    emoji: '🎟️',
    bg: ['#fff6e8', '#ffe8dc', '#f6e7ff'],
    cardBg: '#ffffff',
    ink: '#1f1635',
    muted: 'rgba(31,22,53,0.68)',
    accent1: '#ff6b9d',
    accent2: '#7c5cff',
    accent3: '#26c496',
    pillBg: '#1f1635',
    pillText: '#fff6e8',
    stripeAlpha: 0.2,
  },
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = url
  })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.closePath()
}

/**
 * Exact match for CSS `object-cover` + `objectPosition: (x%, y%)` + `transformOrigin: (x%, y%)` + `scale(zoom)`.
 */
function drawFramedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  frame?: Partial<ImageFrame> | null,
) {
  const f = normalizeFrame(frame)
  const fx = f.x / 100
  const fy = f.y / 100
  const baseScale = Math.max(dw / img.width, dh / img.height)
  const bw = img.width * baseScale
  const bh = img.height * baseScale
  const ox = (dw - bw) * fx
  const oy = (dh - bh) * fy
  const px = dw * fx
  const py = dh * fy
  const zw = bw * f.zoom
  const zh = bh * f.zoom
  const zx = px + (ox - px) * f.zoom
  const zy = py + (oy - py) * f.zoom
  ctx.drawImage(img, dx + zx, dy + zy, zw, zh)
}

function drawSparkle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(cx, cy - r)
  ctx.quadraticCurveTo(cx, cy, cx + r, cy)
  ctx.quadraticCurveTo(cx, cy, cx, cy + r)
  ctx.quadraticCurveTo(cx, cy, cx - r, cy)
  ctx.quadraticCurveTo(cx, cy, cx, cy - r)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text
  let out = text
  while (out.length > 1 && ctx.measureText(out + '…').width > maxW) {
    out = out.slice(0, -1)
  }
  return out + '…'
}

function formatDayPill(dateStr: string | null): string | null {
  if (!dateStr) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr)
  if (!m) return dateStr
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()
}

export type LineupCardButtonProps = {
  event: ConEvent
  cosplays: CosplaySummary[]
  planned: Record<string, string | null>
  wornUrls: Record<string, string | null>
  getCoverUrl: (path: string | null) => string | null
  onUploadWornPhoto: (cosplayId: string, file: File) => Promise<void>
}

export function LineupCardButton({
  event,
  cosplays,
  planned,
  wornUrls,
  getCoverUrl,
  onUploadWornPhoto,
}: LineupCardButtonProps) {
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [theme, setTheme] = useState<CardTheme>('wrapped')
  const [mode, setMode] = useState<CardMode>('before')
  const [afterLayout, setAfterLayout] = useState<AfterLayout>('split')
  const [uploadingId, setUploadingId] = useState<string | null>(null)
  const [rendering, setRendering] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const totalMinutes = useMemo(
    () => cosplays.reduce((sum, c) => sum + minutesSpent(c.time_logs), 0),
    [cosplays],
  )
  const avgPct = useMemo(() => {
    if (cosplays.length === 0) return 0
    return Math.round(cosplays.reduce((sum, c) => sum + progressPercent(c.items, c.status), 0) / cosplays.length)
  }, [cosplays])

  const renderCard = useCallback(async (canvas: HTMLCanvasElement) => {
    setRendering(true)
    try {
      const W = 1080
      const H = 1350
      canvas.width = W
      canvas.height = H
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const t = THEMES[theme]

      // 1. Vibrant background gradient
      const bg = ctx.createLinearGradient(0, 0, W, H)
      bg.addColorStop(0, t.bg[0])
      bg.addColorStop(0.52, t.bg[1])
      bg.addColorStop(1, t.bg[2])
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, W, H)

      // 2. Spotify Wrapped–style glowing ribbons & radial blobs
      ctx.save()
      const blob1 = ctx.createRadialGradient(160, 140, 20, 160, 140, 440)
      blob1.addColorStop(0, t.accent1)
      blob1.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.globalAlpha = t.stripeAlpha
      ctx.fillStyle = blob1
      ctx.fillRect(0, 0, W, H)

      const blob2 = ctx.createRadialGradient(W - 120, H - 180, 30, W - 120, H - 180, 520)
      blob2.addColorStop(0, t.accent2)
      blob2.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = blob2
      ctx.fillRect(0, 0, W, H)

      // Diagonal Wrapped wave ribbons
      ctx.globalAlpha = theme === 'wrapped' ? 0.16 : 0.22
      ctx.strokeStyle = t.accent3
      ctx.lineWidth = 44
      ctx.beginPath()
      ctx.moveTo(-80, 290)
      ctx.bezierCurveTo(320, 140, 720, 410, W + 80, 220)
      ctx.stroke()

      ctx.strokeStyle = t.accent1
      ctx.lineWidth = 26
      ctx.beginPath()
      ctx.moveTo(-80, H - 220)
      ctx.bezierCurveTo(360, H - 360, 720, H - 80, W + 80, H - 260)
      ctx.stroke()
      ctx.restore()

      // Sparkles
      drawSparkle(ctx, 96, 86, 20, t.accent3)
      drawSparkle(ctx, W - 92, 114, 24, t.accent1)
      drawSparkle(ctx, W - 148, 72, 11, t.accent2)
      drawSparkle(ctx, 112, H - 82, 14, t.accent2)
      drawSparkle(ctx, W - 98, H - 96, 18, t.accent3)

      // 3. Bold Editorial Header Banner
      const year = event.start_date.slice(0, 4) || '2027'
      const kicker = mode === 'after'
        ? (afterLayout === 'split' ? `✨ ${year} CON RECAP · REF VS. IRL` : `📸 ${year} CON RECAP · HOW I LOOKED`)
        : `🎟️ ${year} CON LINEUP`

      // Kicker pill
      ctx.save()
      ctx.font = '800 24px ui-rounded, system-ui, sans-serif'
      const kickerW = ctx.measureText(kicker).width + 48
      ctx.fillStyle = t.pillBg
      roundRect(ctx, 64, 58, kickerW, 46, 23)
      ctx.fill()
      ctx.fillStyle = t.pillText
      ctx.fillText(kicker, 88, 89)
      ctx.restore()

      // Event Title
      ctx.fillStyle = t.ink
      ctx.font = '900 62px ui-rounded, system-ui, sans-serif'
      ctx.fillText(truncateText(ctx, event.name, W - 128), 64, 174)

      // Dates & Location
      ctx.fillStyle = t.muted
      ctx.font = '700 28px ui-sans-serif, system-ui, sans-serif'
      const metaLine = [formatEventDates(event.start_date, event.end_date), event.location].filter(Boolean).join('   ·   ')
      ctx.fillText(truncateText(ctx, metaLine, W - 128), 64, 218)

      // Wrapped stat pills row
      const pills = [
        `${cosplays.length} COSPLAY${cosplays.length === 1 ? '' : 'S'}`,
        ...(totalMinutes > 0 ? [`⏱️ ${formatMinutes(totalMinutes).toUpperCase()} BUILT`] : []),
        mode === 'before' ? `${avgPct}% READY` : `✨ CON COMPLETE`,
      ]
      let pillX = 64
      ctx.font = '800 20px ui-sans-serif, system-ui, sans-serif'
      for (const pText of pills) {
        const pw = ctx.measureText(pText).width + 34
        ctx.fillStyle = theme === 'wrapped' ? 'rgba(255,255,255,0.14)' : 'rgba(59,47,92,0.09)'
        roundRect(ctx, pillX, 240, pw, 38, 19)
        ctx.fill()
        ctx.fillStyle = t.ink
        ctx.fillText(pText, pillX + 17, 266)
        pillX += pw + 14
      }

      // 4. Cosplay Grid (up to 6 cosplays; split mode looks best in 1-2 cols)
      const shown = cosplays.slice(0, mode === 'after' && afterLayout === 'split' ? 4 : 6)
      const cols = mode === 'after' && afterLayout === 'split'
        ? (shown.length <= 2 ? 1 : 2)
        : (shown.length <= 1 ? 1 : shown.length <= 4 ? 2 : 3)
      const rows = Math.ceil(Math.max(1, shown.length) / cols)
      const gap = 28
      const areaX = 64
      const areaY = 304
      const areaW = W - 128
      const areaH = H - areaY - 108
      const cardW = (areaW - gap * (cols - 1)) / cols
      const cardH = Math.min(rows === 1 ? 760 : 480, (areaH - gap * (rows - 1)) / rows)

      const [coverImgs, wornImgs] = await Promise.all([
        Promise.all(shown.map((c) => {
          const url = getCoverUrl(c.cover_image_path)
          return url ? loadImage(url) : Promise.resolve(null)
        })),
        Promise.all(shown.map((c) => {
          const url = wornUrls[c.id]
          return url ? loadImage(url) : Promise.resolve(null)
        })),
      ])

      shown.forEach((c, idx) => {
        const col = idx % cols
        const row = Math.floor(idx / cols)
        const x = areaX + col * (cardW + gap)
        const y = areaY + row * (cardH + gap)
        const accent = c.color || t.accent1

        ctx.save()
        // Drop shadow
        ctx.shadowColor = theme === 'wrapped' ? 'rgba(0,0,0,0.45)' : 'rgba(59,47,92,0.16)'
        ctx.shadowBlur = 24
        ctx.shadowOffsetY = 10
        ctx.fillStyle = t.cardBg
        roundRect(ctx, x, y, cardW, cardH, 32)
        ctx.fill()
        ctx.restore()

        // Card border
        ctx.save()
        ctx.strokeStyle = accent
        ctx.lineWidth = 5
        roundRect(ctx, x, y, cardW, cardH, 32)
        ctx.stroke()

        const pad = 14
        const footerH = 106
        const imgX = x + pad
        const imgY = y + pad
        const imgW = cardW - pad * 2
        const imgH = cardH - pad - footerH

        const refImg = coverImgs[idx]
        const wornImg = wornImgs[idx]

        if (mode === 'after' && afterLayout === 'split') {
          const halfGap = 8
          const halfW = (imgW - halfGap) / 2

          // Left half: Reference photo (exact user framing!)
          ctx.save()
          roundRect(ctx, imgX, imgY, halfW, imgH, 20)
          ctx.clip()
          if (refImg) {
            drawFramedImage(ctx, refImg, imgX, imgY, halfW, imgH, c.cover_frame)
          } else {
            ctx.fillStyle = accent
            ctx.fillRect(imgX, imgY, halfW, imgH)
            ctx.fillStyle = '#ffffff'
            ctx.font = '800 54px ui-rounded, system-ui, sans-serif'
            ctx.textAlign = 'center'
            ctx.fillText('REF', imgX + halfW / 2, imgY + imgH / 2 + 18)
            ctx.textAlign = 'left'
          }
          ctx.restore()

          // Right half: Actual worn con photo!
          const rx = imgX + halfW + halfGap
          ctx.save()
          roundRect(ctx, rx, imgY, halfW, imgH, 20)
          ctx.clip()
          if (wornImg) {
            drawFramedImage(ctx, wornImg, rx, imgY, halfW, imgH, null)
          } else {
            ctx.fillStyle = theme === 'wrapped' ? '#2c1e54' : '#efe8ff'
            ctx.fillRect(rx, imgY, halfW, imgH)
            ctx.fillStyle = t.muted
            ctx.font = '700 22px ui-sans-serif, system-ui, sans-serif'
            ctx.textAlign = 'center'
            ctx.fillText('Upload IRL photo', rx + halfW / 2, imgY + imgH / 2 + 8)
            ctx.textAlign = 'left'
          }
          ctx.restore()

          // REF & IRL pills
          ctx.fillStyle = 'rgba(15,8,34,0.78)'
          roundRect(ctx, imgX + 12, imgY + imgH - 42, 64, 30, 15)
          ctx.fill()
          ctx.fillStyle = '#ffffff'
          ctx.font = '800 16px ui-sans-serif, system-ui, sans-serif'
          ctx.fillText('REF', imgX + 26, imgY + imgH - 21)

          ctx.fillStyle = t.accent2
          roundRect(ctx, rx + 12, imgY + imgH - 42, 82, 30, 15)
          ctx.fill()
          ctx.fillStyle = '#140829'
          ctx.fillText('IRL ✨', rx + 24, imgY + imgH - 21)
        } else {
          // Single full framed photo (Before-Con uses cover_frame; After-Con worn_only uses wornImg fallback cover)
          const activeImg = mode === 'after' ? (wornImg ?? refImg) : refImg
          const activeFrame = mode === 'after' && wornImg ? null : c.cover_frame
          ctx.save()
          roundRect(ctx, imgX, imgY, imgW, imgH, 22)
          ctx.clip()
          if (activeImg) {
            drawFramedImage(ctx, activeImg, imgX, imgY, imgW, imgH, activeFrame)
          } else {
            ctx.fillStyle = accent
            ctx.fillRect(imgX, imgY, imgW, imgH)
            ctx.fillStyle = '#ffffff'
            ctx.font = '900 92px ui-rounded, system-ui, sans-serif'
            ctx.textAlign = 'center'
            ctx.fillText(c.character_name.slice(0, 1).toUpperCase(), imgX + imgW / 2, imgY + imgH / 2 + 30)
            ctx.textAlign = 'left'
          }
          ctx.restore()
        }

        // Day pill (top-left over image)
        const dayText = formatDayPill(planned[c.id])
        if (dayText) {
          ctx.font = '800 18px ui-sans-serif, system-ui, sans-serif'
          const dw = ctx.measureText(dayText).width + 26
          ctx.fillStyle = t.accent3
          roundRect(ctx, imgX + 12, imgY + 12, dw, 34, 17)
          ctx.fill()
          ctx.fillStyle = '#1c1333'
          ctx.fillText(dayText, imgX + 25, imgY + 35)
        }

        // Card footer text
        const textY = imgY + imgH + 40
        ctx.fillStyle = t.ink
        ctx.font = '800 30px ui-rounded, system-ui, sans-serif'
        ctx.fillText(truncateText(ctx, c.character_name, cardW - 36), x + 20, textY)

        const pct = progressPercent(c.items, c.status)
        const subline = mode === 'after'
          ? [c.series, c.variant].filter(Boolean).join(' · ') || 'Worn at ' + event.name
          : [c.series, `${pct}% ready`].filter(Boolean).join(' · ')
        ctx.fillStyle = t.muted
        ctx.font = '600 21px ui-sans-serif, system-ui, sans-serif'
        ctx.fillText(truncateText(ctx, subline, cardW - 36), x + 20, textY + 32)

        // Mini progress bar on Before-Con cards
        if (mode === 'before') {
          const barY = y + cardH - 22
          const barW = cardW - 40
          ctx.fillStyle = theme === 'wrapped' ? 'rgba(255,255,255,0.16)' : 'rgba(59,47,92,0.12)'
          roundRect(ctx, x + 20, barY, barW, 8, 4)
          ctx.fill()
          ctx.fillStyle = accent
          roundRect(ctx, x + 20, barY, Math.max(8, barW * (pct / 100)), 8, 4)
          ctx.fill()
        }
        ctx.restore()
      })

      // 5. Footer Watermark
      ctx.fillStyle = t.muted
      ctx.font = '800 26px ui-rounded, system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('COSTUMIZER ✨  ·  costumizer.com', W / 2, H - 40)
      ctx.textAlign = 'left'
    } finally {
      setRendering(false)
    }
  }, [theme, mode, afterLayout, event, cosplays, planned, wornUrls, getCoverUrl, totalMinutes, avgPct])

  useEffect(() => {
    if (!open || !canvasRef.current) return
    void renderCard(canvasRef.current)
  }, [open, renderCard])

  async function handleDownload() {
    if (!canvasRef.current) return
    await renderCard(canvasRef.current)
    const link = document.createElement('a')
    const slug = event.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    link.download = `${slug}-${mode === 'after' ? 'recap' : 'lineup'}.png`
    link.href = canvasRef.current.toDataURL('image/png')
    link.click()
    toast({ title: 'Instagram-ready 4:5 PNG downloaded!', emoji: '📸' })
  }

  async function handleWornUpload(cosplayId: string, file: File | null) {
    if (!file) return
    setUploadingId(cosplayId)
    try {
      await onUploadWornPhoto(cosplayId, file)
      setMode('after')
    } finally {
      setUploadingId(null)
    }
  }

  return (
    <>
      <Button variant="secondary" size="sm" disabled={cosplays.length === 0} onClick={() => setOpen(true)}>
        <Sparkles size={16} aria-hidden /> Lineup &amp; Recap Card
      </Button>

      <Modal open={open} onClose={() => setOpen(false)} title="Instagram Lineup & Con Recap Studio ✨" size="lg">
        <div className="grid gap-5 md:grid-cols-12">
          {/* Controls */}
          <div className="flex flex-col gap-4 md:col-span-6">
            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-ink/65">1. Card Type</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={mode === 'before'}
                  onClick={() => setMode('before')}
                  className={`rounded-2xl border-2 p-2.5 text-left text-xs font-semibold transition ${
                    mode === 'before' ? 'border-candy bg-candy/15' : 'border-ink/10 bg-white/70 hover:border-lilac'
                  }`}
                >
                  <span className="block font-display text-sm">🎟️ Before Con</span>
                  My upcoming lineup
                </button>
                <button
                  type="button"
                  aria-pressed={mode === 'after'}
                  onClick={() => setMode('after')}
                  className={`rounded-2xl border-2 p-2.5 text-left text-xs font-semibold transition ${
                    mode === 'after' ? 'border-mint bg-mint/20' : 'border-ink/10 bg-white/70 hover:border-lilac'
                  }`}
                >
                  <span className="block font-display text-sm">📸 After Con</span>
                  Recap &amp; Ref vs. IRL
                </button>
              </div>
            </div>

            {mode === 'after' && (
              <div className="flex flex-col gap-2 rounded-2xl bg-lilac/15 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-ink/70">After-Con Layout</p>
                <div className="inline-flex overflow-hidden rounded-full border-2 border-ink/15 bg-white text-xs font-semibold">
                  <button
                    type="button"
                    aria-pressed={afterLayout === 'split'}
                    onClick={() => setAfterLayout('split')}
                    className={`flex-1 px-3 py-1.5 ${afterLayout === 'split' ? 'bg-candy text-ink' : 'hover:bg-lilac/20'}`}
                  >
                    Ref + IRL Split
                  </button>
                  <button
                    type="button"
                    aria-pressed={afterLayout === 'worn_only'}
                    onClick={() => setAfterLayout('worn_only')}
                    className={`flex-1 px-3 py-1.5 ${afterLayout === 'worn_only' ? 'bg-mint text-ink' : 'hover:bg-lilac/20'}`}
                  >
                    Worn Photos Only
                  </button>
                </div>

                <p className="mt-1 text-xs font-semibold text-ink/75">Upload how you looked at {event.name}:</p>
                <ul className="flex max-h-44 flex-col gap-1.5 overflow-y-auto pr-1">
                  {cosplays.slice(0, 6).map((c) => {
                    const hasWorn = Boolean(wornUrls[c.id])
                    const inputId = `worn-upload-${c.id}`
                    return (
                      <li key={c.id} className="flex items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-1.5 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          {hasWorn && <img src={wornUrls[c.id]!} alt="" className="h-7 w-7 rounded-lg object-cover" />}
                          <span className="truncate font-semibold">{c.character_name}</span>
                        </div>
                        <label
                          htmlFor={inputId}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-candy/35 px-2.5 py-1 text-[11px] font-bold hover:bg-candy/60"
                        >
                          <Camera size={12} aria-hidden />
                          {uploadingId === c.id ? 'Uploading…' : hasWorn ? 'Change' : 'Add photo'}
                        </label>
                        <input
                          id={inputId}
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          className="sr-only"
                          onChange={(e) => {
                            void handleWornUpload(c.id, e.target.files?.[0] ?? null)
                            e.target.value = ''
                          }}
                        />
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}

            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-ink/65">2. Wrapped Style</p>
              <div className="grid grid-cols-3 gap-2">
                {(Object.entries(THEMES) as [CardTheme, typeof THEMES[CardTheme]][]).map(([id, cfg]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={theme === id}
                    onClick={() => setTheme(id)}
                    className={`rounded-2xl border-2 p-2 text-center text-xs font-bold transition ${
                      theme === id ? 'border-ink ring-2 ring-candy/50' : 'border-ink/10 hover:border-lilac'
                    }`}
                    style={{ background: `linear-gradient(135deg, ${cfg.bg[0]}, ${cfg.bg[1]})`, color: cfg.ink }}
                  >
                    <span className="block text-base">{cfg.emoji}</span>
                    {cfg.label}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-ink/65">
              Uses your exact custom cover framing (focal point + zoom) for every cosplay · Exports at <strong>1080×1350</strong> (Instagram 4:5 portrait).
            </p>

            <Button onClick={() => void handleDownload()} disabled={rendering}>
              <Download size={16} aria-hidden /> {rendering ? 'Rendering…' : 'Download 4:5 PNG 📸'}
            </Button>
          </div>

          {/* Live Canvas Preview */}
          <div className="flex flex-col items-center justify-center rounded-3xl bg-ink/5 p-3 md:col-span-6">
            <canvas
              ref={canvasRef}
              className="w-full max-w-[300px] rounded-2xl shadow-xl"
              style={{ aspectRatio: '4 / 5' }}
            />
          </div>
        </div>
      </Modal>
    </>
  )
}
