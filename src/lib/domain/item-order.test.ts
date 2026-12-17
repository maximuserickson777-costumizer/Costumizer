import { describe, expect, it } from 'vitest'
import { moveItem, orderCategories } from './item-order'
import type { ItemCategory } from './types'

describe('orderCategories', () => {
  it('uses default order when none saved', () => {
    expect(orderCategories(null, ['shoes', 'clothing', 'wig'])).toEqual(['clothing', 'wig', 'shoes'])
  })
  it('puts saved order first, ignoring absent/unknown, appending new ones', () => {
    expect(orderCategories(['wig', 'bogus', 'props', 'shoes'], ['clothing', 'wig', 'shoes']))
      .toEqual(['wig', 'shoes', 'clothing'])
  })
})

const it_ = (id: string, category: ItemCategory, position: number) => ({ id, category, position })

describe('moveItem', () => {
  const items = [
    it_('a', 'clothing', 0), it_('b', 'clothing', 1), it_('c', 'clothing', 2),
    it_('d', 'wig', 0), it_('e', 'wig', 1),
  ]
  it('reorders within a category', () => {
    const r = moveItem(items, 'a', 'clothing', 2)
    expect(r.items.filter((i) => i.category === 'clothing').sort((x, y) => x.position - y.position).map((i) => i.id))
      .toEqual(['b', 'c', 'a'])
    expect(r.updates.map((u) => u.id).sort()).toEqual(['a', 'b', 'c'])
    expect(r.updates.find((u) => u.id === 'a')).toEqual({ id: 'a', category: 'clothing', position: 2 })
  })
  it('moves across categories renumbering both', () => {
    const r = moveItem(items, 'b', 'wig', 1)
    const get = (id: string) => r.items.find((i) => i.id === id)!
    expect(get('b')).toMatchObject({ category: 'wig', position: 1 })
    expect(get('e')).toMatchObject({ category: 'wig', position: 2 })
    expect(get('c')).toMatchObject({ category: 'clothing', position: 1 })
    expect(get('a')).toMatchObject({ position: 0 })
    expect(r.updates.map((u) => u.id).sort()).toEqual(['b', 'c', 'e'])
  })
  it('clamps index, handles empty target category, no-ops for unknown/unchanged', () => {
    expect(moveItem(items, 'a', 'props', 99).items.find((i) => i.id === 'a')).toMatchObject({ category: 'props', position: 0 })
    expect(moveItem(items, 'zzz', 'wig', 0)).toEqual({ items, updates: [] })
    expect(moveItem(items, 'a', 'clothing', 0).updates).toEqual([])
  })
  it('does not mutate input', () => {
    const copy = JSON.parse(JSON.stringify(items))
    moveItem(items, 'a', 'wig', 0)
    expect(items).toEqual(copy)
  })
})
