import type { SupabaseClient } from '@supabase/supabase-js'
import type { Cosplay, CosplaySummary } from '@/lib/domain/types'
import { toSummary } from './cosplay-helpers'

export type CosplayInput = {
  character_name: string
  series: string | null
  variant: string | null
  notes: string | null
  budget: number | null
  deadline: string | null
  color: string | null
  status?: Cosplay['status']
  started_at?: string | null
}

export type CosplayPatch = Partial<
  CosplayInput & Pick<Cosplay, 'status' | 'is_favourite' | 'is_archived' | 'started_at' | 'finished_at' | 'cover_image_path' | 'cover_frame' | 'category_order' | 'share_token'>
>

export async function listCosplaySummaries(sb: SupabaseClient): Promise<CosplaySummary[]> {
  const primary = await sb
    .from('cosplays')
    .select('*, items(price,estimated_price,shipping_cost,quantity,status,item_steps(is_done)), time_logs(minutes), cosplay_events(event_id,planned_day,events(start_date))')
    .order('updated_at', { ascending: false })
  if (!primary.error) return (primary.data ?? []).map((r) => toSummary(r as never))
  // Graceful fallback if migration 0010 (estimated_price/shipping_cost) hasn't been applied yet.
  const mid = await sb
    .from('cosplays')
    .select('*, items(price,quantity,status,item_steps(is_done)), time_logs(minutes), cosplay_events(event_id,planned_day,events(start_date))')
    .order('updated_at', { ascending: false })
  if (!mid.error) return (mid.data ?? []).map((r) => toSummary(r as never))
  // Graceful fallback if migration 0005 (item_steps) hasn't been applied yet.
  const fallback = await sb
    .from('cosplays')
    .select('*, items(price,quantity,status), time_logs(minutes), cosplay_events(event_id,planned_day,events(start_date))')
    .order('updated_at', { ascending: false })
  if (fallback.error) throw fallback.error
  return (fallback.data ?? []).map((r) => toSummary(r as never))
}

export async function getCosplay(sb: SupabaseClient, id: string): Promise<Cosplay | null> {
  const { data, error } = await sb.from('cosplays').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return (data as Cosplay | null) ?? null
}

export async function createCosplay(sb: SupabaseClient, input: CosplayInput): Promise<Cosplay> {
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const { data, error } = await sb.from('cosplays').insert({ ...input, user_id: user.id }).select().single()
  if (error) throw error
  return data as Cosplay
}

export async function updateCosplay(sb: SupabaseClient, id: string, patch: CosplayPatch): Promise<Cosplay> {
  const { data, error } = await sb.from('cosplays').update(patch).eq('id', id).select().single()
  if (error) throw error
  return data as Cosplay
}

export async function deleteCosplay(sb: SupabaseClient, id: string): Promise<void> {
  const [{ data: row }, { data: cPhotos }, { data: items }] = await Promise.all([
    sb.from('cosplays').select('cover_image_path').eq('id', id).maybeSingle(),
    sb.from('cosplay_photos').select('storage_path').eq('cosplay_id', id).then((r) => r, () => ({ data: null })),
    sb.from('items').select('id').eq('cosplay_id', id).then((r) => r, () => ({ data: null })),
  ])
  const itemIds = ((items as { id: string }[] | null) ?? []).map((i) => i.id)
  const iPhotos = itemIds.length
    ? await sb.from('item_photos').select('storage_path').in('item_id', itemIds).then((r) => r.data, () => null)
    : null
  const cover = (row as { cover_image_path: string | null } | null)?.cover_image_path ?? null
  const refPaths = [
    ...(((cPhotos as { storage_path: string }[] | null) ?? []).map((p) => p.storage_path)),
    ...(((iPhotos as { storage_path: string }[] | null) ?? []).map((p) => p.storage_path)),
  ]
  const { error } = await sb.from('cosplays').delete().eq('id', id)
  if (error) throw error
  if (cover) {
    // Best effort: an orphaned file isn't worth failing the delete for.
    await sb.storage.from('cosplay-covers').remove([cover]).catch(() => undefined)
  }
  if (refPaths.length) {
    await sb.storage.from('reference-photos').remove(refPaths).catch(() => undefined)
  }
}
