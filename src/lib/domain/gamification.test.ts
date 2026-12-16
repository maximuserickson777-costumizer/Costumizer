import { describe, it, expect } from 'vitest'
import { computeXp, levelFor, earnedBadges, newlyEarned, EMPTY_STATS, BADGES } from './gamification'

describe('gamification', () => {
  it('computeXp', () => {
    expect(computeXp({
      ...EMPTY_STATS, buy_items_done: 2, make_items_done: 1, tasks_done: 3,
      minutes_logged: 44, cosplays_started: 1, cosplays_completed: 1,
    })).toBe(166)
    expect(computeXp(EMPTY_STATS)).toBe(0)
  })
  it('levelFor', () => {
    const l1 = levelFor(0)
    expect(l1).toMatchObject({ level: 1, title: 'Thread Apprentice', fraction: 0, nextMin: 100 })
    const l2 = levelFor(166)
    expect(l2.level).toBe(2)
    expect(l2.fraction).toBeCloseTo(66 / 200)
    expect(levelFor(100).level).toBe(2)
    const l6 = levelFor(5000)
    expect(l6).toMatchObject({ level: 6, nextMin: null, fraction: 1 })
  })
  it('earnedBadges', () => {
    const codes = earnedBadges({ ...EMPTY_STATS, make_items_done: 1, linked_items: 10 }).map((b) => b.code)
    expect(codes).toEqual(['first_stitch', 'bargain_hunter'])
    expect(BADGES).toHaveLength(8)
  })
  it('newlyEarned', () => {
    const r = newlyEarned(EMPTY_STATS, { ...EMPTY_STATS, cosplays_completed: 1, cosplays_started: 1 })
    expect(r.badges.map((b) => b.code)).toEqual(['finisher'])
    expect(r.levelUp?.level).toBe(2)
  })
  it('no change or decrease', () => {
    const x = { ...EMPTY_STATS, tasks_done: 30 }
    expect(newlyEarned(x, x)).toEqual({ badges: [], levelUp: null })
    const down = newlyEarned({ ...EMPTY_STATS, cosplays_completed: 1 }, EMPTY_STATS)
    expect(down.levelUp).toBeNull()
    expect(down.badges).toEqual([])
  })
})
