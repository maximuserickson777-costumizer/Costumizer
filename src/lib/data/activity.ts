import type { SupabaseClient } from '@supabase/supabase-js'
import { buildActivity, type ActivityEntry, type RawActivity } from './activity-helpers'

export type { ActivityEntry } from './activity-helpers'

/** Newest-first activity feed. Each source query is capped at `limit` rows. */
export async function getRecentActivity(sb: SupabaseClient, limit = 8): Promise<ActivityEntry[]> {
  const join = 'cosplays(character_name)'
  const [items, tasks, logs, started, finished] = await Promise.all([
    sb.from('items').select(`name,cosplay_id,done_at,${join}`).not('done_at', 'is', null).order('done_at', { ascending: false }).limit(limit),
    sb.from('tasks').select(`title,cosplay_id,done_at,${join}`).not('done_at', 'is', null).order('done_at', { ascending: false }).limit(limit),
    sb.from('time_logs').select(`minutes,cosplay_id,created_at,${join}`).order('created_at', { ascending: false }).limit(limit),
    sb.from('cosplays').select('id,character_name,started_at').not('started_at', 'is', null).order('started_at', { ascending: false }).limit(limit),
    sb.from('cosplays').select('id,character_name,finished_at').not('finished_at', 'is', null).order('finished_at', { ascending: false }).limit(limit),
  ])
  const failed = [items, tasks, logs, started, finished].find((r) => r.error)
  if (failed?.error) throw failed.error
  return buildActivity(
    {
      items: items.data ?? [], tasks: tasks.data ?? [], logs: logs.data ?? [],
      started: started.data ?? [], finished: finished.data ?? [],
    } as unknown as RawActivity,
    limit,
  )
}
