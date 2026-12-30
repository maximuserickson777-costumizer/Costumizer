import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PhotoshootDetail } from '@/components/photoshoots/PhotoshootDetail'
import { listCosplaySummaries } from '@/lib/data/cosplays'
import { getPhotoshoot } from '@/lib/data/photoshoots'
import type { CosplaySummary } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/server'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function PhotoshootDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID.test(id)) notFound()

  const sb = await createClient()
  const [shoot, cosplays] = await Promise.all([
    getPhotoshoot(sb, id).catch(() => null),
    listCosplaySummaries(sb).catch(() => [] as CosplaySummary[]),
  ])

  if (!shoot) {
    return (
      <div className="sticker !transform-none mx-auto max-w-lg p-6 text-center">
        <p className="mb-2 text-4xl" aria-hidden="true">🔍</p>
        <h1 className="font-display mb-2 text-2xl">We couldn&apos;t find that photoshoot</h1>
        <Link href="/photoshoots" className="font-semibold underline">← Back to photoshoots</Link>
      </div>
    )
  }

  return (
    <PhotoshootDetail
      initialShoot={shoot}
      cosplays={cosplays.map((c) => ({ id: c.id, character_name: c.character_name, series: c.series }))}
    />
  )
}
