import type { SupabaseClient } from '@supabase/supabase-js'
import type { UserStats } from '@/lib/domain/types'
import { EMPTY_STATS } from '@/lib/domain/gamification'

export async function getUserStats(sb: SupabaseClient): Promise<UserStats> {
  try {
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return EMPTY_STATS
    const { data, error } = await sb.from('user_stats').select('*').eq('user_id', user.id).maybeSingle()
    if (error || !data) return { ...EMPTY_STATS, user_id: user.id }
    return { ...EMPTY_STATS, ...(data as Partial<UserStats>), user_id: user.id }
  } catch {
    return EMPTY_STATS
  }
}
