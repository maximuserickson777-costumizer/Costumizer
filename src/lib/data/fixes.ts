import type { SupabaseClient } from '@supabase/supabase-js'
import type { CosplayFix, FixKind } from '@/lib/domain/types'
import { taskDonePatch } from './detail-helpers'

export type CosplayFixInput = {
  cosplay_id: string
  kind: FixKind
  item_id: string | null
  title: string
  notes: string | null
  position?: number
}

export type CosplayFixPatch = Partial<Pick<CosplayFix, 'kind' | 'item_id' | 'title' | 'notes' | 'is_done' | 'position'>>

export async function listCosplayFixes(sb: SupabaseClient, cosplayId: string): Promise<CosplayFix[]> {
  const { data, error } = await sb
    .from('cosplay_fixes')
    .select('*')
    .eq('cosplay_id', cosplayId)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as CosplayFix[]
}

export async function createCosplayFix(sb: SupabaseClient, input: CosplayFixInput): Promise<CosplayFix> {
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const { data, error } = await sb
    .from('cosplay_fixes')
    .insert({ ...input, user_id: user.id })
    .select()
    .single()
  if (error) throw error
  return data as CosplayFix
}

export async function updateCosplayFix(sb: SupabaseClient, id: string, patch: CosplayFixPatch): Promise<CosplayFix> {
  const body = patch.is_done !== undefined ? { ...patch, ...taskDonePatch(patch.is_done) } : patch
  const { data, error } = await sb.from('cosplay_fixes').update(body).eq('id', id).select().single()
  if (error) throw error
  return data as CosplayFix
}

export async function deleteCosplayFix(sb: SupabaseClient, id: string): Promise<void> {
  const { error } = await sb.from('cosplay_fixes').delete().eq('id', id)
  if (error) throw error
}
