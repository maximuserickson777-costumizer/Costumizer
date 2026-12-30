import { describe, expect, it } from 'vitest'
import { filterAndSortPhotoshoots } from './photoshoots'
import type { PhotoshootWithPhotos } from './types'

const mk = (overrides: Partial<PhotoshootWithPhotos>): PhotoshootWithPhotos => ({
  id: '1',
  user_id: 'u1',
  cosplay_id: null,
  title: 'Shoot',
  location: null,
  shoot_date: null,
  photographer: null,
  notes: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  photos: [],
  cosplay_name: null,
  cosplay_series: null,
  ...overrides,
})

describe('photoshoots filter and sort', () => {
  const list = [
    mk({ id: 'a', title: 'Sakura Park', cosplay_id: 'c2', cosplay_name: 'Zelda', shoot_date: '2027-04-10', photographer: 'Mina' }),
    mk({ id: 'b', title: 'Arcade Neon', cosplay_id: 'c1', cosplay_name: 'Jinx', shoot_date: '2027-08-20', location: 'Downtown' }),
    mk({ id: 'c', title: 'Beach Sunset', cosplay_id: 'c1', cosplay_name: 'Jinx', shoot_date: null }),
  ]

  it('sorts alphabetically, by date, and by character', () => {
    expect(filterAndSortPhotoshoots(list, { sort: 'alpha' }).map((s) => s.id)).toEqual(['b', 'c', 'a'])
    expect(filterAndSortPhotoshoots(list, { sort: 'date_desc' }).map((s) => s.id)).toEqual(['b', 'a', 'c'])
    expect(filterAndSortPhotoshoots(list, { sort: 'date_asc' }).map((s) => s.id)).toEqual(['a', 'b', 'c'])
    expect(filterAndSortPhotoshoots(list, { sort: 'character' }).map((s) => s.id)).toEqual(['b', 'c', 'a'])
  })

  it('filters by character and search query', () => {
    expect(filterAndSortPhotoshoots(list, { cosplayId: 'c1' }).map((s) => s.id)).toEqual(['b', 'c'])
    expect(filterAndSortPhotoshoots(list, { query: 'mina' }).map((s) => s.id)).toEqual(['a'])
    expect(filterAndSortPhotoshoots(list, { query: 'downtown' }).map((s) => s.id)).toEqual(['b'])
  })
})
