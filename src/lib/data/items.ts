import type { SupabaseClient } from '@supabase/supabase-js'
import type { Item, ItemCategory, ItemMode } from '@/lib/domain/types'
import { itemStatusPatch } from './detail-helpers'

export type ItemInput = {
  cosplay_id: string
  name: string
  mode: ItemMode
  category: ItemCategory
  url: string | null
  store: string | null
  image_url: string | null
  price: number | null
  quantity: number
  notes: string | null
  /** Order within the category; omitted → DB default 0. */
  position?: number
}

export type ItemPatch = Partial<Omit<ItemInput, 'cosplay_id'> & Pick<Item, 'status'>>

export async function listItems(sb: SupabaseClient, cosplayId: string): Promise<Item[]> {
  const { data, error } = await sb.from('items').select('*').eq('cosplay_id', cosplayId)
    .order('position', { ascending: true }).order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as Item[]
}

export async function createItem(sb: SupabaseClient, input: ItemInput): Promise<Item> {
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const { data, error } = await sb.from('items').insert({ ...input, user_id: user.id }).select().single()
  if (error) throw error
  return data as Item
}

/** Setting `status` also sets/clears `done_at`. */
export async function updateItem(sb: SupabaseClient, id: string, patch: ItemPatch): Promise<Item> {
  const body = patch.status ? { ...patch, ...itemStatusPatch(patch.status) } : patch
  const { data, error } = await sb.from('items').update(body).eq('id', id).select().single()
  if (error) throw error
  return data as Item
}

export async function deleteItem(sb: SupabaseClient, id: string): Promise<void> {
  const { data: photos } = await sb.from('item_photos').select('storage_path').eq('item_id', id).then((r) => r, () => ({ data: null }))
  const { error } = await sb.from('items').delete().eq('id', id)
  if (error) throw error
  const paths = ((photos as { storage_path: string }[] | null) ?? []).map((p) => p.storage_path)
  if (paths.length) {
    await sb.storage.from('reference-photos').remove(paths).catch(() => undefined)
  }
}

/** Persist drag-and-drop order. One update per row (small lists); throws on the first error. */
export async function reorderItems(
  sb: SupabaseClient,
  updates: { id: string; category: ItemCategory; position: number }[],
): Promise<void> {
  const results = await Promise.all(
    updates.map(({ id, category, position }) =>
      sb.from('items').update({ category, position }).eq('id', id)),
  )
  const failed = results.find((r) => r.error)
  if (failed?.error) throw failed.error
}
