import type { SupabaseClient } from '@supabase/supabase-js'
import type { ConEvent } from '@/lib/domain/types'

export async function listEvents(sb: SupabaseClient): Promise<ConEvent[]> {
  const { data, error } = await sb.from('events').select('*').order('start_date', { ascending: true })
  if (error) throw error
  return (data ?? []) as ConEvent[]
}

/** Event ids a cosplay is currently assigned to. */
export async function listAssignedEventIds(sb: SupabaseClient, cosplayId: string): Promise<string[]> {
  const { data, error } = await sb.from('cosplay_events').select('event_id').eq('cosplay_id', cosplayId)
  if (error) throw error
  return (data ?? []).map((r) => (r as { event_id: string }).event_id)
}

export async function assignCosplay(sb: SupabaseClient, eventId: string, cosplayId: string, plannedDay: string | null = null): Promise<void> {
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const { error } = await sb
    .from('cosplay_events')
    .upsert({ event_id: eventId, cosplay_id: cosplayId, user_id: user.id, planned_day: plannedDay }, { onConflict: 'cosplay_id,event_id' })
  if (error) throw error
}

export async function unassignCosplay(sb: SupabaseClient, eventId: string, cosplayId: string): Promise<void> {
  const { error } = await sb.from('cosplay_events').delete().eq('event_id', eventId).eq('cosplay_id', cosplayId)
  if (error) throw error
}
