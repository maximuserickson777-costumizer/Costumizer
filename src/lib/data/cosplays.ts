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
}

export type CosplayPatch = Partial<
  CosplayInput & Pick<Cosplay, 'status' | 'is_favourite' | 'is_archived' | 'started_at' | 'finished_at' | 'cover_image_path' | 'category_order'>
>

export async function listCosplaySummaries(sb: SupabaseClient): Promise<CosplaySummary[]> {
  const { data, error } = await sb
    .from('cosplays')
    .select('*, items(price,quantity,status), time_logs(minutes), cosplay_events(event_id)')
    .order('updated_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map((r) => toSummary(r as never))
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
  const { data: row } = await sb.from('cosplays').select('cover_image_path').eq('id', id).maybeSingle()
  const cover = (row as { cover_image_path: string | null } | null)?.cover_image_path ?? null
  const { error } = await sb.from('cosplays').delete().eq('id', id)
  if (error) throw error
  if (cover) {
    // Best effort: an orphaned file isn't worth failing the delete for.
    await sb.storage.from('cosplay-covers').remove([cover]).catch(() => undefined)
  }
}
