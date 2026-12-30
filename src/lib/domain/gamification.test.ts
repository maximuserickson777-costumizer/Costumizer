import { describe, it, expect } from 'vitest'
import { earnedBadges, newlyEarned, EMPTY_STATS, BADGES } from './gamification'

describe('gamification (badges)', () => {
  it('has 20 unique badges', () => {
    expect(BADGES).toHaveLength(20)
    expect(new Set(BADGES.map((b) => b.code)).size).toBe(20)
  })

  it('earns badges based on stats', () => {
    const codes = earnedBadges({
      ...EMPTY_STATS,
      make_items_done: 1,
      linked_items: 10,
      reference_photos_count: 8,
      fixes_done: 3,
      steps_done: 15,
    }).map((b) => b.code)
    expect(codes).toEqual(['first_stitch', 'bargain_hunter', 'step_by_step', 'mood_board', 'glow_up'])
  })

  it('detects newly earned badges', () => {
    const gained = newlyEarned(EMPTY_STATS, {
      ...EMPTY_STATS,
      cosplays_completed: 3,
      events_planned: 3,
      distinct_categories_done: 5,
    })
    expect(gained.map((b) => b.code)).toEqual(['jack_of_all_trades', 'finisher', 'triple_threat', 'con_hopper'])
  })

  it('returns empty on no change or decrease', () => {
    const x = { ...EMPTY_STATS, tasks_done: 30 }
    expect(newlyEarned(x, x)).toEqual([])
    expect(newlyEarned({ ...EMPTY_STATS, cosplays_completed: 1 }, EMPTY_STATS)).toEqual([])
  })
})
