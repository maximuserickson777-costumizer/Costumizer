import type { SupabaseClient } from '@supabase/supabase-js'
import type { TimeLog } from '@/lib/domain/types'

export type TimeLogInput = { cosplay_id: string; minutes: number; note: string | null; logged_on: string }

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
  const { data, error } = await sb.from('time_logs').insert({ ...input, user_id: user.id }).select().single()
  if (error) throw error
  return data as TimeLog
}

export async function deleteTimeLog(sb: SupabaseClient, id: string): Promise<void> {
  const { error } = await sb.from('time_logs').delete().eq('id', id)
  if (error) throw error
}
