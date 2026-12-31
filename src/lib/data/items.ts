import type { SupabaseClient } from '@supabase/supabase-js'
import type { Item, ItemCategory, ItemMode, ItemStatus, ShoppingItem, WardrobeItem } from '@/lib/domain/types'
import { itemStatusPatch } from './detail-helpers'
import { isMissingSchemaError } from './errors'

export type ItemInput = {
  cosplay_id: string
  name: string
  mode: ItemMode
  category: ItemCategory
  url: string | null
  store: string | null
  image_url: string | null
  price: number | null
  estimated_price?: number | null
  shipping_cost?: number | null
  reused_from_item_id?: string | null
  expires_on?: string | null
  in_wardrobe?: boolean
  status?: ItemStatus
  quantity: number
  notes: string | null
  /** Order within the category; omitted → DB default 0. */
  position?: number
}

export type ItemPatch = Partial<Omit<ItemInput, 'cosplay_id'> & Pick<Item, 'status'>>

function stripProFields<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const copy = { ...obj }
  delete copy.estimated_price
  delete copy.shipping_cost
  delete copy.reused_from_item_id
  delete copy.expires_on
  delete copy.in_wardrobe
  return copy
}

export async function listItems(sb: SupabaseClient, cosplayId: string): Promise<Item[]> {
  const { data, error } = await sb.from('items').select('*').eq('cosplay_id', cosplayId)
    .order('position', { ascending: true }).order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as Item[]
}

export async function createItem(sb: SupabaseClient, input: ItemInput): Promise<Item> {
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const statusExtra = input.status ? itemStatusPatch(input.status) : {}
  const payload = { ...input, ...statusExtra, user_id: user.id }
  const { data, error } = await sb.from('items').insert(payload).select().single()
  if (!error) return data as Item
  if (!isMissingSchemaError(error)) throw error
  // Fallback before migration 0010 is applied
  const fb = await sb.from('items').insert(stripProFields(payload)).select().single()
  if (fb.error) throw fb.error
  return fb.data as Item
}

/** Setting `status` also sets/clears `done_at`. */
export async function updateItem(sb: SupabaseClient, id: string, patch: ItemPatch): Promise<Item> {
  const body = patch.status ? { ...patch, ...itemStatusPatch(patch.status) } : patch
  const { data, error } = await sb.from('items').update(body).eq('id', id).select().single()
  if (!error) return data as Item
  if (!isMissingSchemaError(error)) throw error
  const fb = await sb.from('items').update(stripProFields(body as Record<string, unknown>)).eq('id', id).select().single()
  if (fb.error) throw fb.error
  return fb.data as Item
}

/** Items explicitly saved to Wardrobe Stash (never 'materials') — selectable when adding an existing wardrobe item. */
export async function listCompletedWardrobeItems(sb: SupabaseClient): Promise<WardrobeItem[]> {
  const primary = await sb
    .from('items')
    .select('*, cosplays!inner(character_name, series, cover_image_path, cover_frame), item_photos(storage_path, position, frame)')
    .eq('in_wardrobe', true)
    .neq('category', 'materials')
    .order('done_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
  if (!primary.error) {
    return ((primary.data ?? []) as unknown as (Item & {
      cosplays: { character_name: string; series: string | null; cover_image_path?: string | null; cover_frame?: { x: number; y: number; zoom: number } | null }
      item_photos?: { storage_path: string; position: number; frame?: { x: number; y: number; zoom: number } | null }[]
    })[]).map((row) => {
      const { cosplays, item_photos, ...item } = row
      const firstPhoto = [...(item_photos ?? [])].sort((a, b) => a.position - b.position)[0]
      return {
        ...item,
        source_cosplay_name: cosplays.character_name,
        source_cosplay_series: cosplays.series,
        source_photo_path: firstPhoto?.storage_path ?? null,
        source_photo_frame: firstPhoto?.frame ?? null,
        cosplay_cover_path: cosplays.cover_image_path ?? null,
        cosplay_cover_frame: cosplays.cover_frame ?? null,
      }
    })
  }
  // Fallback before migration 0014 (in_wardrobe) is applied
  const fb = await sb
    .from('items')
    .select('*, cosplays!inner(character_name, series, cover_image_path), item_photos(storage_path, position, frame)')
    .eq('status', 'done')
    .neq('category', 'materials')
    .order('done_at', { ascending: false, nullsFirst: false })
  if (fb.error) throw fb.error
  return ((fb.data ?? []) as unknown as (Item & {
    cosplays: { character_name: string; series: string | null; cover_image_path?: string | null }
    item_photos?: { storage_path: string; position: number; frame?: { x: number; y: number; zoom: number } | null }[]
  })[]).map((row) => {
    const { cosplays, item_photos, ...item } = row
    const firstPhoto = [...(item_photos ?? [])].sort((a, b) => a.position - b.position)[0]
    return {
      ...item,
      source_cosplay_name: cosplays.character_name,
      source_cosplay_series: cosplays.series,
      source_photo_path: firstPhoto?.storage_path ?? null,
      source_photo_frame: firstPhoto?.frame ?? null,
      cosplay_cover_path: cosplays.cover_image_path ?? null,
      cosplay_cover_frame: null,
    }
  })
}

/** All Buy items (including completed ones for undo/toggle) across active (non-archived) cosplays. */
export async function listShoppingItems(sb: SupabaseClient): Promise<ShoppingItem[]> {
  const { data, error } = await sb
    .from('items')
    .select('*, cosplays!inner(character_name, series, color, is_archived, cover_image_path, cover_frame), item_photos(storage_path, position, frame)')
    .eq('mode', 'buy')
    .eq('cosplays.is_archived', false)
    .order('store', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })
  if (error) {
    const fb = await sb
      .from('items')
      .select('*, cosplays!inner(character_name, series, color, is_archived, cover_image_path)')
      .eq('mode', 'buy')
      .eq('cosplays.is_archived', false)
      .order('store', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false })
    if (fb.error) throw fb.error
    return ((fb.data ?? []) as unknown as (Item & {
      cosplays: { character_name: string; series: string | null; color: string | null; is_archived: boolean; cover_image_path?: string | null }
    })[]).map((row) => {
      const { cosplays, ...item } = row
      return {
        ...item,
        cosplay_name: cosplays.character_name,
        cosplay_series: cosplays.series,
        cosplay_color: cosplays.color,
        source_photo_path: null,
        source_photo_frame: null,
        cosplay_cover_path: cosplays.cover_image_path ?? null,
        cosplay_cover_frame: null,
      }
    })
  }
  return ((data ?? []) as unknown as (Item & {
    cosplays: { character_name: string; series: string | null; color: string | null; is_archived: boolean; cover_image_path?: string | null; cover_frame?: { x: number; y: number; zoom: number } | null }
    item_photos?: { storage_path: string; position: number; frame?: { x: number; y: number; zoom: number } | null }[]
  })[]).map((row) => {
    const { cosplays, item_photos, ...item } = row
    const firstPhoto = [...(item_photos ?? [])].sort((a, b) => a.position - b.position)[0]
    return {
      ...item,
      cosplay_name: cosplays.character_name,
      cosplay_series: cosplays.series,
      cosplay_color: cosplays.color,
      source_photo_path: firstPhoto?.storage_path ?? null,
      source_photo_frame: firstPhoto?.frame ?? null,
      cosplay_cover_path: cosplays.cover_image_path ?? null,
      cosplay_cover_frame: cosplays.cover_frame ?? null,
    }
  })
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
