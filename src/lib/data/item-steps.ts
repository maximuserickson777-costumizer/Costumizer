import type { SupabaseClient } from '@supabase/supabase-js'
import type { ItemStep } from '@/lib/domain/types'
import { taskDonePatch } from './detail-helpers'

export type ItemStepInput = { item_id: string; title: string; position: number }
export type ItemStepPatch = Partial<Pick<ItemStep, 'title' | 'is_done' | 'position'>>

export async function listSteps(sb: SupabaseClient, itemIds: string[]): Promise<ItemStep[]> {
  if (itemIds.length === 0) return []
  const { data, error } = await sb.from('item_steps').select('*').in('item_id', itemIds)
    .order('position', { ascending: true }).order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as ItemStep[]
}

export async function createStep(sb: SupabaseClient, input: ItemStepInput): Promise<ItemStep> {
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const { data, error } = await sb.from('item_steps').insert({ ...input, user_id: user.id }).select().single()
  if (error) throw error
  return data as ItemStep
}

/** Setting `is_done` also sets/clears `done_at`. */
export async function updateStep(sb: SupabaseClient, id: string, patch: ItemStepPatch): Promise<ItemStep> {
  const body = patch.is_done !== undefined ? { ...patch, ...taskDonePatch(patch.is_done) } : patch
  const { data, error } = await sb.from('item_steps').update(body).eq('id', id).select().single()
  if (error) throw error
  return data as ItemStep
}

export async function deleteStep(sb: SupabaseClient, id: string): Promise<void> {
  const { error } = await sb.from('item_steps').delete().eq('id', id)
  if (error) throw error
}
