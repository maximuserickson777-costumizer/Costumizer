import type { SupabaseClient } from '@supabase/supabase-js'
import type { ConEvent } from '@/lib/domain/types'

export type EventWithCosplays = ConEvent & { cosplay_ids: string[] }

export type EventInput = {
  name: string
  location: string | null
  start_date: string
  end_date: string | null
  url: string | null
  notes: string | null
}

export async function listEvents(sb: SupabaseClient): Promise<EventWithCosplays[]> {
  const { data, error } = await sb.from('events').select('*, cosplay_events(cosplay_id)').order('start_date', { ascending: true })
  if (error) throw error
  return (data ?? []).map((r) => {
    const { cosplay_events, ...rest } = r as ConEvent & { cosplay_events: { cosplay_id: string }[] | null }
    return { ...rest, cosplay_ids: (cosplay_events ?? []).map((l) => l.cosplay_id) }
  })
}

export async function getEvent(sb: SupabaseClient, id: string): Promise<EventWithCosplays | null> {
  const { data, error } = await sb.from('events').select('*, cosplay_events(cosplay_id,planned_day)').eq('id', id).maybeSingle()
  if (error) throw error
  if (!data) return null
  const { cosplay_events, ...rest } = data as ConEvent & { cosplay_events: { cosplay_id: string }[] | null }
  return { ...rest, cosplay_ids: (cosplay_events ?? []).map((l) => l.cosplay_id) }
}

export async function listEventLinks(sb: SupabaseClient, eventId: string): Promise<{ cosplay_id: string; planned_day: string | null }[]> {
  const { data, error } = await sb.from('cosplay_events').select('cosplay_id,planned_day').eq('event_id', eventId)
  if (error) throw error
  return (data ?? []) as { cosplay_id: string; planned_day: string | null }[]
}

export async function createEvent(sb: SupabaseClient, input: EventInput): Promise<ConEvent> {
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const { data, error } = await sb.from('events').insert({ ...input, user_id: user.id }).select().single()
  if (error) throw error
  return data as ConEvent
}

export async function updateEvent(sb: SupabaseClient, id: string, patch: Partial<EventInput & Pick<ConEvent, 'share_token'>>): Promise<ConEvent> {
  const { data, error } = await sb.from('events').update(patch).eq('id', id).select().single()
  if (error) throw error
  return data as ConEvent
}

export async function deleteEvent(sb: SupabaseClient, id: string): Promise<void> {
  const { error } = await sb.from('events').delete().eq('id', id)
  if (error) throw error
}

/** Event ids a cosplay is currently assigned to. */
export async function listAssignedEventIds(sb: SupabaseClient, cosplayId: string): Promise<string[]> {
  const { data, error } = await sb.from('cosplay_events').select('event_id').eq('cosplay_id', cosplayId)
  if (error) throw error
  return (data ?? []).map((r) => (r as { event_id: string }).event_id)
}

/** Event links (including optional planned_day) for one cosplay. */
export async function listAssignedEventLinks(
  sb: SupabaseClient,
  cosplayId: string,
): Promise<{ event_id: string; planned_day: string | null }[]> {
  const { data, error } = await sb.from('cosplay_events').select('event_id,planned_day').eq('cosplay_id', cosplayId)
  if (error) throw error
  return (data ?? []) as { event_id: string; planned_day: string | null }[]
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
