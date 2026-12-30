import type { SupabaseClient } from '@supabase/supabase-js'
import type { EventPackingItem, PackingCategory } from '@/lib/domain/types'

export async function listPackingItems(sb: SupabaseClient, eventId: string): Promise<EventPackingItem[]> {
  const { data, error } = await sb
    .from('event_packing_items')
    .select('*')
    .eq('event_id', eventId)
    .order('is_packed', { ascending: true })
    .order('position', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as EventPackingItem[]
}

export async function createPackingItems(
  sb: SupabaseClient,
  items: { event_id: string; cosplay_id?: string | null; category: PackingCategory; title: string; position?: number }[],
): Promise<EventPackingItem[]> {
  if (items.length === 0) return []
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const rows = items.map((it, idx) => ({
    user_id: user.id,
    event_id: it.event_id,
    cosplay_id: it.cosplay_id ?? null,
    category: it.category,
    title: it.title,
    position: it.position ?? idx,
  }))
  const { data, error } = await sb.from('event_packing_items').insert(rows).select()
  if (error) throw error
  return (data ?? []) as EventPackingItem[]
}

export async function togglePackingItem(
  sb: SupabaseClient,
  id: string,
  is_packed: boolean,
): Promise<EventPackingItem> {
  const { data, error } = await sb.from('event_packing_items').update({ is_packed }).eq('id', id).select().single()
  if (error) throw error
  return data as EventPackingItem
}

export async function deletePackingItem(sb: SupabaseClient, id: string): Promise<void> {
  const { error } = await sb.from('event_packing_items').delete().eq('id', id)
  if (error) throw error
}
