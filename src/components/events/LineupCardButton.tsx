'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { formatEventDates } from '@/lib/domain/events'
import { progressPercent } from '@/lib/domain/progress'
import type { ConEvent, CosplaySummary } from '@/lib/domain/types'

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

export function LineupCardButton({
  event,
  cosplays,
  planned,
  getCoverUrl,
}: {
  event: ConEvent
  cosplays: CosplaySummary[]
  planned: Record<string, string | null>
  getCoverUrl: (path: string | null) => string | null
}) {
  const { toast } = useToast()
  const [rendering, setRendering] = useState(false)

  async function downloadCard() {
    setRendering(true)
    try {
      const W = 1080
      const H = 1350
      const canvas = document.createElement('canvas')
      canvas.width = W
      canvas.height = H
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Canvas unsupported')

      // Pastel background gradient
      const bg = ctx.createLinearGradient(0, 0, W, H)
      bg.addColorStop(0, '#ffe4f4')
      bg.addColorStop(0.5, '#ede5ff')
      bg.addColorStop(1, '#dcf4ff')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, W, H)

      // Subtle sparkles
      ctx.fillStyle = 'rgba(255,255,255,0.8)'
      for (let i = 0; i < 36; i++) {
        const sx = ((i * 197) % (W - 80)) + 40
        const sy = ((i * 263) % (H - 80)) + 40
        ctx.beginPath()
        ctx.arc(sx, sy, (i % 3) + 2, 0, Math.PI * 2)
        ctx.fill()
      }

      // Header card
      ctx.fillStyle = '#ffffff'
      roundRect(ctx, 64, 64, W - 128, 220, 36)
      ctx.fill()
      ctx.strokeStyle = 'rgba(59,47,92,0.12)'
      ctx.lineWidth = 4
      ctx.stroke()

      ctx.fillStyle = '#ff8fc7'
      ctx.font = '700 28px system-ui, sans-serif'
      ctx.fillText('✨ MY CON LINEUP', 108, 128)

      ctx.fillStyle = '#3b2f5c'
      ctx.font = '800 54px system-ui, sans-serif'
      ctx.fillText(event.name.slice(0, 26), 108, 196)

      ctx.fillStyle = 'rgba(59,47,92,0.72)'
      ctx.font = '600 28px system-ui, sans-serif'
      const sub = [formatEventDates(event.start_date, event.end_date), event.location].filter(Boolean).join('  ·  ')
      ctx.fillText(sub.slice(0, 55), 108, 246)

      // Grid of up to 6 cosplays
      const shown = cosplays.slice(0, 6)
      const cols = shown.length <= 2 ? Math.max(1, shown.length) : shown.length <= 4 ? 2 : 3
      const rows = Math.ceil(Math.max(1, shown.length) / cols)
      const gap = 32
      const areaX = 64
      const areaY = 324
      const areaW = W - 128
      const areaH = H - areaY - 120
      const cardW = (areaW - gap * (cols - 1)) / cols
      const cardH = Math.min(460, (areaH - gap * (rows - 1)) / rows)

      const images = await Promise.all(
        shown.map((c) => {
          const url = getCoverUrl(c.cover_image_path)
          return url ? loadImage(url) : Promise.resolve(null)
        }),
      )

      shown.forEach((c, idx) => {
        const col = idx % cols
        const row = Math.floor(idx / cols)
        const x = areaX + col * (cardW + gap)
        const y = areaY + row * (cardH + gap)

        ctx.save()
        ctx.fillStyle = '#ffffff'
        roundRect(ctx, x, y, cardW, cardH, 30)
        ctx.fill()
        ctx.strokeStyle = c.color || 'rgba(59,47,92,0.14)'
        ctx.lineWidth = 5
        ctx.stroke()

        const imgH = cardH - 120
        ctx.save()
        roundRect(ctx, x + 12, y + 12, cardW - 24, imgH, 22)
        ctx.clip()
        const img = images[idx]
        if (img) {
          const scale = Math.max((cardW - 24) / img.width, imgH / img.height)
          const dw = img.width * scale
          const dh = img.height * scale
          ctx.drawImage(img, x + 12 + ((cardW - 24) - dw) / 2, y + 12 + (imgH - dh) / 2, dw, dh)
        } else {
          ctx.fillStyle = c.color || '#b8a4ff'
          ctx.fillRect(x + 12, y + 12, cardW - 24, imgH)
          ctx.fillStyle = '#ffffff'
          ctx.font = '800 84px system-ui, sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText(c.character_name.slice(0, 1).toUpperCase(), x + cardW / 2, y + 12 + imgH / 2 + 28)
          ctx.textAlign = 'left'
        }
        ctx.restore()

        const day = planned[c.id]
        const pct = progressPercent(c.items, c.status)
        if (day) {
          ctx.fillStyle = '#ffe08f'
          roundRect(ctx, x + 22, y + 22, 165, 38, 19)
          ctx.fill()
          ctx.fillStyle = '#3b2f5c'
          ctx.font = '700 20px system-ui, sans-serif'
          ctx.fillText(day, x + 36, y + 48)
        }

        ctx.fillStyle = '#3b2f5c'
        ctx.font = '800 30px system-ui, sans-serif'
        ctx.fillText(c.character_name.slice(0, 20), x + 22, y + imgH + 54)

        ctx.fillStyle = 'rgba(59,47,92,0.7)'
        ctx.font = '600 22px system-ui, sans-serif'
        const meta = [c.series, `${pct}% ready`].filter(Boolean).join(' · ')
        ctx.fillText(meta.slice(0, 28), x + 22, y + imgH + 90)
        ctx.restore()
      })

      // Footer
      ctx.fillStyle = 'rgba(59,47,92,0.68)'
      ctx.font = '700 28px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('Planned with Costumizer ✨  ·  costumizer.com', W / 2, H - 46)

      const link = document.createElement('a')
      link.download = `${event.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-lineup.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
      toast({ title: 'Lineup graphic downloaded!', emoji: '🖼️' })
    } catch {
      toast({ title: "Couldn't generate lineup graphic", emoji: '🙈' })
    } finally {
      setRendering(false)
    }
  }

  return (
    <Button variant="secondary" size="sm" disabled={rendering || cosplays.length === 0} onClick={() => void downloadCard()}>
      <Download size={16} aria-hidden /> {rendering ? 'Rendering…' : 'Lineup Card PNG'}
    </Button>
  )
}
