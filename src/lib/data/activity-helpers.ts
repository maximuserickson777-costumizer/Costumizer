import { formatMinutes } from '@/lib/domain/progress'

export type ActivityKind = 'item_done' | 'task_done' | 'time_logged' | 'cosplay_started' | 'cosplay_completed'

export interface ActivityEntry {
  kind: ActivityKind
  label: string
  cosplayId: string
  at: string
}

type Named = { character_name: string } | { character_name: string }[] | null

export interface RawActivity {
  items: { name: string; cosplay_id: string; done_at: string | null; cosplays?: Named }[]
  tasks: { title: string; cosplay_id: string; done_at: string | null; cosplays?: Named }[]
  logs: { minutes: number; cosplay_id: string; created_at: string | null; cosplays?: Named }[]
  started: { id: string; character_name: string; started_at: string | null }[]
  finished: { id: string; character_name: string; finished_at: string | null }[]
}

const nameOf = (c: Named | undefined): string => {
  const one = Array.isArray(c) ? c[0] : c
  return one?.character_name ?? 'a cosplay'
}

const ms = (at: string) => {
  const t = Date.parse(at)
  return Number.isNaN(t) ? 0 : t
}

/** Merge per-source rows into one newest-first feed with friendly labels. */
export function buildActivity(raw: RawActivity, limit = 8): ActivityEntry[] {
  const out: ActivityEntry[] = []
  for (const i of raw.items) if (i.done_at) out.push({ kind: 'item_done', label: `Finished “${i.name}” for ${nameOf(i.cosplays)}`, cosplayId: i.cosplay_id, at: i.done_at })
  for (const t of raw.tasks) if (t.done_at) out.push({ kind: 'task_done', label: `Checked off “${t.title}” for ${nameOf(t.cosplays)}`, cosplayId: t.cosplay_id, at: t.done_at })
  for (const l of raw.logs) if (l.created_at) out.push({ kind: 'time_logged', label: `Logged ${formatMinutes(l.minutes)} on ${nameOf(l.cosplays)}`, cosplayId: l.cosplay_id, at: l.created_at })
  for (const c of raw.started) if (c.started_at) out.push({ kind: 'cosplay_started', label: `Started ${c.character_name}`, cosplayId: c.id, at: c.started_at })
  for (const c of raw.finished) if (c.finished_at) out.push({ kind: 'cosplay_completed', label: `Completed ${c.character_name} 🎉`, cosplayId: c.id, at: c.finished_at })
  return out.sort((a, b) => ms(b.at) - ms(a.at)).slice(0, Math.max(0, limit))
}

export const ACTIVITY_EMOJI: Record<ActivityKind, string> = {
  item_done: '🧵',
  task_done: '✅',
  time_logged: '⏱️',
  cosplay_started: '🌱',
  cosplay_completed: '🏆',
}
