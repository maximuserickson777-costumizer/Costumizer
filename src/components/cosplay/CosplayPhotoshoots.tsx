'use client'
/* eslint-disable @next/next/no-img-element */

import Link from 'next/link'
import { Camera, Plus } from 'lucide-react'
import { formatShootDate } from '@/lib/domain/photoshoots'
import type { PhotoshootWithPhotos } from '@/lib/domain/types'

export function CosplayPhotoshoots({
  cosplayId,
  shoots,
  getPhotoUrl,
}: {
  cosplayId: string
  shoots: PhotoshootWithPhotos[]
  getPhotoUrl: (photo: { storage_path: string }) => string
}) {
  return (
    <section aria-labelledby="cosplay-shoots-h" className="sticker !transform-none flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="cosplay-shoots-h" className="font-display text-2xl font-semibold">Photoshoots 📸</h2>
        <Link
          href={`/photoshoots?new=1&cosplay=${cosplayId}`}
          className="font-display inline-flex items-center gap-1 rounded-full bg-candy/35 px-3 py-1 text-xs font-semibold hover:bg-candy/60"
        >
          <Plus size={14} aria-hidden /> Add photoshoot
        </Link>
      </div>

      {shoots.length === 0 ? (
        <p className="text-sm text-ink/65">
          No photoshoots linked to this cosplay yet.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shoots.map((shoot) => {
            const refPhoto = shoot.photos[0]
            const refUrl = refPhoto ? getPhotoUrl(refPhoto) : null
            const dateLabel = formatShootDate(shoot.shoot_date)
            return (
              <li key={shoot.id}>
                <Link
                  href={`/photoshoots/${shoot.id}`}
                  className="flex items-center gap-3 rounded-2xl border-2 border-ink/10 bg-white p-2.5 transition hover:border-candy hover:shadow-sm"
                >
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-lilac/15">
                    {refUrl ? (
                      <img src={refUrl} alt={shoot.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-ink/40">
                        <Camera size={22} aria-hidden />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display truncate text-base font-semibold">{shoot.title}</p>
                    <p className="text-xs text-ink/65">{dateLabel ?? 'Date TBA'}</p>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
