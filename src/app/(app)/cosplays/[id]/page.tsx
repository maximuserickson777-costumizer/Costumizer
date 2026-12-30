import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CosplayDetail } from '@/components/cosplay/CosplayDetail'
import { getCosplay } from '@/lib/data/cosplays'
import { listAssignedEventLinks, listEvents } from '@/lib/data/events'
import { listCosplayFixes } from '@/lib/data/fixes'
import { listSteps } from '@/lib/data/item-steps'
import { listCompletedWardrobeItems, listItems } from '@/lib/data/items'
import { listCosplayPhotos, listItemPhotos } from '@/lib/data/photos'
import { listCosplayPhotoshoots } from '@/lib/data/photoshoots'
import { getProfile } from '@/lib/data/profile'
import { coverUrl } from '@/lib/data/storage'
import { listTasks } from '@/lib/data/tasks'
import { listTimeLogs } from '@/lib/data/time-logs'
import { listWipPhotos } from '@/lib/data/wip-photos'
import type { ConEvent, CosplayFix, CosplayPhoto, ItemPhoto, ItemStep, PhotoshootWithPhotos, WardrobeItem, WipPhoto } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/server'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function load(id: string) {
  try {
    const sb = await createClient()
    const cosplay = await getCosplay(sb, id)
    if (!cosplay) return { kind: 'missing' as const }
    const [items, tasks, logs, profile, events, assigned, cosplayPhotos, wipPhotos, wardrobeItems, fixes, photoshoots] = await Promise.all([
      listItems(sb, id),
      listTasks(sb, id),
      listTimeLogs(sb, id),
      getProfile(sb),
      listEvents(sb).catch(() => [] as ConEvent[]),
      listAssignedEventLinks(sb, id).catch(() => [] as { event_id: string; planned_day: string | null }[]),
      listCosplayPhotos(sb, id).catch(() => [] as CosplayPhoto[]),
      listWipPhotos(sb, id).catch(() => [] as WipPhoto[]),
      listCompletedWardrobeItems(sb).catch(() => [] as WardrobeItem[]),
      listCosplayFixes(sb, id).catch(() => [] as CosplayFix[]),
      listCosplayPhotoshoots(sb, id).catch(() => [] as PhotoshootWithPhotos[]),
    ])
    const itemIds = items.map((i) => i.id)
    const [steps, itemPhotos] = await Promise.all([
      listSteps(sb, itemIds).catch(() => [] as ItemStep[]),
      listItemPhotos(sb, itemIds).catch(() => [] as ItemPhoto[]),
    ])
    return {
      kind: 'ok' as const,
      cosplay, items, steps, cosplayPhotos, itemPhotos, wipPhotos, wardrobeItems, fixes, photoshoots, tasks, logs, profile, events, assigned,
      cover: coverUrl(sb, cosplay.cover_image_path),
    }
  } catch {
    return { kind: 'error' as const }
  }
}

export default async function CosplayDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID.test(id)) notFound()
  const data = await load(id)
  if (data.kind === 'missing') notFound()
  if (data.kind === 'error') {
    return (
      <div className="sticker !transform-none mx-auto max-w-lg p-6 text-center">
        <p className="mb-2 text-4xl" aria-hidden="true">🙈</p>
        <h1 className="font-display mb-2 text-2xl">We couldn’t load this cosplay</h1>
        <p className="mb-4 text-ink/70">Something went wrong talking to the database. If this is a brand-new project, make sure the migrations have been run.</p>
        <Link href="/cosplays" className="font-semibold underline">← Back to cosplays</Link>
      </div>
    )
  }
  return (
    <CosplayDetail
      initialCosplay={data.cosplay}
      initialItems={data.items}
      initialSteps={data.steps}
      initialCosplayPhotos={data.cosplayPhotos}
      initialItemPhotos={data.itemPhotos}
      initialWipPhotos={data.wipPhotos}
      initialWardrobeItems={data.wardrobeItems}
      initialFixes={data.fixes}
      initialPhotoshoots={data.photoshoots}
      initialTasks={data.tasks}
      initialLogs={data.logs}
      events={data.events}
      assignedEventLinks={data.assigned}
      currency={data.profile.currency}
      initialCoverUrl={data.cover}
    />
  )
}
