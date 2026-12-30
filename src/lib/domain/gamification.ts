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
  steps_done: 0,
  reference_photos_count: 0,
  fixes_done: 0,
  total_cosplays: 0,
  favourite_cosplays: 0,
  events_planned: 0,
  distinct_categories_done: 0,
}

export interface BadgeDef {
  code: string
  name: string
  description: string
  emoji: string
  earned: (s: UserStats) => boolean
}

export const BADGES: BadgeDef[] = [
  // Crafting & Buying
  { code: 'first_stitch', name: 'First Stitch', description: 'Finish your first handmade element', emoji: '🪡', earned: (s) => s.make_items_done >= 1 },
  { code: 'craft_apprentice', name: 'Craft Apprentice', description: 'Finish 10 handmade elements', emoji: '✂️', earned: (s) => s.make_items_done >= 10 },
  { code: 'master_crafter', name: 'Master Crafter', description: 'Finish 25 handmade elements', emoji: '🪄', earned: (s) => s.make_items_done >= 25 },
  { code: 'first_haul', name: 'First Haul', description: 'Get your first bought element', emoji: '🛍️', earned: (s) => s.buy_items_done >= 1 },
  { code: 'wardrobe_builder', name: 'Wardrobe Builder', description: 'Get 10 bought elements', emoji: '👗', earned: (s) => s.buy_items_done >= 10 },
  { code: 'jack_of_all_trades', name: 'Jack of All Trades', description: 'Finish elements across 5 different categories', emoji: '🎨', earned: (s) => s.distinct_categories_done >= 5 },
  // Cosplay Milestones
  { code: 'dream_weaver', name: 'Big Dreamer', description: 'Start 5 cosplays', emoji: '🌱', earned: (s) => s.cosplays_started >= 5 },
  { code: 'finisher', name: 'Finisher', description: 'Complete your first cosplay', emoji: '🏁', earned: (s) => s.cosplays_completed >= 1 },
  { code: 'triple_threat', name: 'Triple Threat', description: 'Complete 3 cosplays', emoji: '🎭', earned: (s) => s.cosplays_completed >= 3 },
  { code: 'cosplay_veteran', name: 'Cosplay Veteran', description: 'Complete 5 cosplays', emoji: '🌟', earned: (s) => s.cosplays_completed >= 5 },
  { code: 'hall_of_fame', name: 'Hall of Fame', description: 'Complete 10 cosplays', emoji: '👑', earned: (s) => s.cosplays_completed >= 10 },
  // Events & Planning
  { code: 'con_ready', name: 'Con Ready', description: 'Finish every cosplay for an event before it starts', emoji: '🎟️', earned: (s) => s.con_ready_events >= 1 },
  { code: 'con_hopper', name: 'Con Hopper', description: 'Plan 3 events', emoji: '🎪', earned: (s) => s.events_planned >= 3 },
  { code: 'bargain_hunter', name: 'Bargain Hunter', description: 'Link 10 elements to a shop page', emoji: '🔗', earned: (s) => s.linked_items >= 10 },
  // Crafting Time & Detail
  { code: 'marathon', name: 'Marathon Crafter', description: 'Log 10 hours on one cosplay', emoji: '⏱️', earned: (s) => s.max_minutes_one_cosplay >= 600 },
  { code: 'dedicated_maker', name: 'Dedicated Maker', description: 'Log 25 hours total across all cosplays', emoji: '🔥', earned: (s) => s.minutes_logged >= 1500 },
  { code: 'checklist_champ', name: 'Checklist Champ', description: 'Complete 25 reminders', emoji: '✅', earned: (s) => s.tasks_done >= 25 },
  { code: 'step_by_step', name: 'Step by Step', description: 'Check off 15 element steps', emoji: '📋', earned: (s) => s.steps_done >= 15 },
  { code: 'mood_board', name: 'Mood Board', description: 'Upload 8 reference photos', emoji: '📸', earned: (s) => s.reference_photos_count >= 8 },
  { code: 'glow_up', name: 'Glow Up', description: 'Complete 3 post-completion fixes or upgrades', emoji: '✨', earned: (s) => s.fixes_done >= 3 },
]

export function earnedBadges(s: UserStats): BadgeDef[] {
  return BADGES.filter((b) => b.earned(s))
}

export function newlyEarned(before: UserStats, after: UserStats): BadgeDef[] {
  const had = new Set(earnedBadges(before).map((b) => b.code))
  return earnedBadges(after).filter((b) => !had.has(b.code))
}
