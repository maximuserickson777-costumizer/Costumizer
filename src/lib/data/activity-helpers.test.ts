import { describe, expect, it } from 'vitest'
import { buildActivity, type RawActivity } from './activity-helpers'

const empty: RawActivity = { items: [], tasks: [], logs: [], started: [], finished: [] }

describe('buildActivity', () => {
  it('merges sources newest first with labels', () => {
    const out = buildActivity({
      items: [{ name: 'Wig', cosplay_id: 'c1', done_at: '2026-12-10T10:00:00Z', cosplays: { character_name: 'Zelda' } }],
      tasks: [{ title: 'Iron cape', cosplay_id: 'c1', done_at: '2026-12-12T10:00:00Z', cosplays: [{ character_name: 'Zelda' }] }],
      logs: [{ minutes: 90, cosplay_id: 'c2', created_at: '2026-12-11T10:00:00Z', cosplays: null }],
      started: [{ id: 'c2', character_name: 'Link', started_at: '2026-12-01' }],
      finished: [{ id: 'c3', character_name: 'Sora', finished_at: '2026-12-14' }],
    })
    expect(out.map((e) => e.kind)).toEqual(['cosplay_completed', 'task_done', 'time_logged', 'item_done', 'cosplay_started'])
    expect(out[1].label).toContain('Zelda')
    expect(out[2].label).toBe('Logged 1h 30m on a cosplay')
    expect(out[0].cosplayId).toBe('c3')
  })
  it('skips null timestamps and respects limit', () => {
    const out = buildActivity({
      ...empty,
      items: [
        { name: 'A', cosplay_id: 'c', done_at: null },
        { name: 'B', cosplay_id: 'c', done_at: '2026-01-01T00:00:00Z' },
        { name: 'C', cosplay_id: 'c', done_at: '2026-01-02T00:00:00Z' },
      ],
    }, 1)
    expect(out).toHaveLength(1)
    expect(out[0].label).toContain('C')
  })
})
