import { ShoppingWardrobeHub } from '@/components/shopping/ShoppingWardrobeHub'
import { listCompletedWardrobeItems, listShoppingItems } from '@/lib/data/items'
import { getProfile } from '@/lib/data/profile'
import type { ShoppingItem, WardrobeItem } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function ShoppingPage() {
  const sb = await createClient()
  const [shopping, wardrobe, profile] = await Promise.all([
    listShoppingItems(sb).catch(() => [] as ShoppingItem[]),
    listCompletedWardrobeItems(sb).catch(() => [] as WardrobeItem[]),
    getProfile(sb),
  ])
  return (
    <ShoppingWardrobeHub
      initialShopping={shopping}
      initialWardrobe={wardrobe}
      currency={profile.currency || 'USD'}
      measurements={profile.measurements ?? null}
    />
  )
}
