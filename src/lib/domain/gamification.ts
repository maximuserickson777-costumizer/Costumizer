import type { UserStats } from './types'

export const EMPTY_STATS: UserStats = {
  user_id: '',
  buy_items_done: 0,
  make_items_done: 0,
  tasks_done: 0,
  minutes_logged: 0,
  max_minutes_one_cosplay: 0,
  cosplays_started: 0,
  cosplays_completed: 0,
  linked_items: 0,
  con_ready_events: 0,
}

export function computeXp(s: UserStats): number {
  return (
    s.buy_items_done * 10 +
    s.make_items_done * 15 +
    s.tasks_done * 3 +
    Math.floor(s.minutes_logged / 15) +
    s.cosplays_started * 20 +
    s.cosplays_completed * 100
  )
}

export const LEVELS: { min: number; title: string; emoji: string }[] = [
  { min: 0, title: 'Thread Apprentice', emoji: '🧵' },
  { min: 100, title: 'Glue Gun Gremlin', emoji: '🔥' },
  { min: 300, title: 'Foam Sorcerer', emoji: '🪄' },
  { min: 700, title: 'Wig Wizard', emoji: '💇' },
  { min: 1500, title: 'Armor Artisan', emoji: '🛡️' },
  { min: 3000, title: 'Legendary Crafter', emoji: '👑' },
]

export interface LevelInfo {
  level: number
  title: string
  emoji: string
  xp: number
  currentMin: number
  nextMin: number | null
  fraction: number
}

export function levelFor(xp: number): LevelInfo {
  let idx = 0
  LEVELS.forEach((l, i) => { if (xp >= l.min) idx = i })
  const cur = LEVELS[idx]
  const next = LEVELS[idx + 1] ?? null
  const fraction = next ? (xp - cur.min) / (next.min - cur.min) : 1
  return {
    level: idx + 1, title: cur.title, emoji: cur.emoji, xp,
    currentMin: cur.min, nextMin: next ? next.min : null, fraction,
  }
}

export interface BadgeDef {
  code: string
  name: string
  description: string
  emoji: string
  earned: (s: UserStats) => boolean
}

export const BADGES: BadgeDef[] = [
  { code: 'first_stitch', name: 'First Stitch', description: 'Finish your first handmade item', emoji: '🪡', earned: (s) => s.make_items_done >= 1 },
  { code: 'first_haul', name: 'First Haul', description: 'Get your first bought item', emoji: '🛍️', earned: (s) => s.buy_items_done >= 1 },
  { code: 'finisher', name: 'Finisher', description: 'Complete a cosplay', emoji: '🏁', earned: (s) => s.cosplays_completed >= 1 },
  { code: 'triple_threat', name: 'Triple Threat', description: 'Complete 3 cosplays', emoji: '🎭', earned: (s) => s.cosplays_completed >= 3 },
  { code: 'con_ready', name: 'Con Ready', description: 'Finish every cosplay for an event before it starts', emoji: '🎟️', earned: (s) => s.con_ready_events >= 1 },
  { code: 'bargain_hunter', name: 'Bargain Hunter', description: 'Link 10 items to a shop page', emoji: '🔗', earned: (s) => s.linked_items >= 10 },
  { code: 'marathon', name: 'Marathon Crafter', description: 'Log 10 hours on one cosplay', emoji: '⏱️', earned: (s) => s.max_minutes_one_cosplay >= 600 },
  { code: 'checklist_champ', name: 'Checklist Champ', description: 'Complete 25 tasks', emoji: '✅', earned: (s) => s.tasks_done >= 25 },
]

export function earnedBadges(s: UserStats): BadgeDef[] {
  return BADGES.filter((b) => b.earned(s))
}

export function newlyEarned(
  before: UserStats,
  after: UserStats,
): { badges: BadgeDef[]; levelUp: LevelInfo | null } {
  const had = new Set(earnedBadges(before).map((b) => b.code))
  const badges = earnedBadges(after).filter((b) => !had.has(b.code))
  const lb = levelFor(computeXp(before))
  const la = levelFor(computeXp(after))
  return { badges, levelUp: la.level > lb.level ? la : null }
}
