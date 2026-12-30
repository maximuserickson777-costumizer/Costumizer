import { ShoppingWardrobeHub } from '@/components/shopping/ShoppingWardrobeHub'
import { listCosplaySummaries } from '@/lib/data/cosplays'
import { listCompletedWardrobeItems, listShoppingItems } from '@/lib/data/items'
import { getProfile } from '@/lib/data/profile'
import type { CosplaySummary, ShoppingItem, WardrobeItem } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function ShoppingPage() {
  const sb = await createClient()
  const [shopping, wardrobe, cosplays, profile] = await Promise.all([
    listShoppingItems(sb).catch(() => [] as ShoppingItem[]),
    listCompletedWardrobeItems(sb).catch(() => [] as WardrobeItem[]),
    listCosplaySummaries(sb).catch(() => [] as CosplaySummary[]),
    getProfile(sb),
  ])
  return (
    <ShoppingWardrobeHub
      initialShopping={shopping}
      initialWardrobe={wardrobe}
      cosplays={cosplays.map((c) => ({
        id: c.id,
        character_name: c.character_name,
        series: c.series,
        variant: c.variant,
        color: c.color,
        cover_image_path: c.cover_image_path,
        is_archived: c.is_archived,
      }))}
      currency={profile.currency || 'USD'}
      measurements={profile.measurements ?? null}
    />
  )
}
