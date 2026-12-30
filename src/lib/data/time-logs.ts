import type { SupabaseClient } from '@supabase/supabase-js'
import type { TimeLog } from '@/lib/domain/types'

export type TimeLogInput = {
  cosplay_id: string
  item_id?: string | null
  minutes: number
  note: string | null
  logged_on: string
}

export async function listTimeLogs(sb: SupabaseClient, cosplayId: string): Promise<TimeLog[]> {
  const { data, error } = await sb
    .from('time_logs').select('*').eq('cosplay_id', cosplayId)
    .order('logged_on', { ascending: false }).order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as TimeLog[]
}

export async function createTimeLog(sb: SupabaseClient, input: TimeLogInput): Promise<TimeLog> {
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const payload = {
    cosplay_id: input.cosplay_id,
    minutes: input.minutes,
    note: input.note,
    logged_on: input.logged_on,
    user_id: user.id,
    ...(input.item_id ? { item_id: input.item_id } : {}),
  }
  const { data, error } = await sb.from('time_logs').insert(payload).select().single()
  if (error) throw error
  return data as TimeLog
}

export async function deleteTimeLog(sb: SupabaseClient, id: string): Promise<void> {
  const { error } = await sb.from('time_logs').delete().eq('id', id)
  if (error) throw error
}
