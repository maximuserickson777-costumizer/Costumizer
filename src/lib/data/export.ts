import type { SupabaseClient } from '@supabase/supabase-js'

async function safeSelect(sb: SupabaseClient, table: string) {
  try {
    const { data, error } = await sb.from(table).select('*')
    if (error) return []
    return data ?? []
  } catch {
    return []
  }
}

export async function exportAllUserData(sb: SupabaseClient) {
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')

  const [
    profiles,
    cosplays,
    items,
    item_steps,
    tasks,
    cosplay_fixes,
    time_logs,
    events,
    cosplay_events,
    event_packing_items,
    cosplay_photos,
    item_photos,
    wip_photos,
    photoshoots,
    photoshoot_photos,
  ] = await Promise.all([
    safeSelect(sb, 'profiles'),
    safeSelect(sb, 'cosplays'),
    safeSelect(sb, 'items'),
    safeSelect(sb, 'item_steps'),
    safeSelect(sb, 'tasks'),
    safeSelect(sb, 'cosplay_fixes'),
    safeSelect(sb, 'time_logs'),
    safeSelect(sb, 'events'),
    safeSelect(sb, 'cosplay_events'),
    safeSelect(sb, 'event_packing_items'),
    safeSelect(sb, 'cosplay_photos'),
    safeSelect(sb, 'item_photos'),
    safeSelect(sb, 'wip_photos'),
    safeSelect(sb, 'photoshoots'),
    safeSelect(sb, 'photoshoot_photos'),
  ])

  return {
    app: 'Costumizer',
    version: 1,
    exported_at: new Date().toISOString(),
    profile: profiles[0] ?? null,
    cosplays,
    items,
    item_steps,
    tasks,
    cosplay_fixes,
    time_logs,
    events,
    cosplay_events,
    event_packing_items,
    cosplay_photos,
    item_photos,
    wip_photos,
    photoshoots,
    photoshoot_photos,
  }
}
