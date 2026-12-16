import type { SupabaseClient } from '@supabase/supabase-js'
import type { ConEvent } from '@/lib/domain/types'

export async function listEvents(sb: SupabaseClient): Promise<ConEvent[]> {
  const { data, error } = await sb.from('events').select('*').order('start_date', { ascending: true })
  if (error) throw error
  return (data ?? []) as ConEvent[]
}
