import { describe, expect, it } from 'vitest'
import { categoryDragId, dragOverMove, finalDrop, itemsIn, moveCategory, parseCategoryDragId } from './item-dnd'
import type { ItemCategory } from './types'

const it_ = (id: string, category: ItemCategory, position: number) => ({ id, category, position })
const items = [
  it_('a', 'clothing', 0), it_('b', 'clothing', 1), it_('c', 'clothing', 2),
  it_('d', 'wig', 0), it_('e', 'wig', 1),
]
const ids = (list: { id: string }[]) => list.map((i) => i.id)

describe('category drag ids', () => {
  it('round-trips and rejects unknown', () => {
    expect(parseCategoryDragId(categoryDragId('wig'))).toBe('wig')
    expect(parseCategoryDragId('cat:bogus')).toBeNull()
    expect(parseCategoryDragId('a')).toBeNull()
  })
})

describe('itemsIn', () => {
  it('sorts by position and keeps array order on ties', () => {
    expect(ids(itemsIn([it_('x', 'wig', 0), it_('y', 'wig', 0), it_('z', 'wig', -1)], 'wig'))).toEqual(['z', 'x', 'y'])
  })
})

describe('dragOverMove', () => {
  it('does nothing within the same category', () => {
    expect(dragOverMove(items, 'a', 'b')).toBe(items)
  })
  it('moves before the hovered item in another category', () => {
    const next = dragOverMove(items, 'a', 'e')
    expect(ids(itemsIn(next, 'wig'))).toEqual(['d', 'a', 'e'])
    expect(ids(itemsIn(next, 'clothing'))).toEqual(['b', 'c'])
  })
  it('appends when hovering a category group', () => {
    const next = dragOverMove(items, 'a', 'cat:wig')
    expect(ids(itemsIn(next, 'wig'))).toEqual(['d', 'e', 'a'])
  })
  it('can drop into a category that has no items yet', () => {
    const next = dragOverMove(items, 'a', 'cat:props')
    expect(ids(itemsIn(next, 'props'))).toEqual(['a'])
  })
})

describe('finalDrop', () => {
  it('reorders within a category and reports changed rows', () => {
    const { items: next, updates } = finalDrop(items, items, 'a', 'c')
    expect(ids(itemsIn(next, 'clothing'))).toEqual(['b', 'c', 'a'])
    expect(updates).toEqual([
      { id: 'b', category: 'clothing', position: 0 },
      { id: 'c', category: 'clothing', position: 1 },
      { id: 'a', category: 'clothing', position: 2 },
    ])
  })
  it('persists a cross-category move made during drag-over', () => {
    const during = dragOverMove(items, 'a', 'e')
    const { items: next, updates } = finalDrop(items, during, 'a', 'a')
    expect(ids(itemsIn(next, 'wig'))).toEqual(['d', 'a', 'e'])
    expect(updates).toContainEqual({ id: 'a', category: 'wig', position: 1 })
    expect(updates).toContainEqual({ id: 'e', category: 'wig', position: 2 })
  })
  it('no-op drop gives no updates', () => {
    expect(finalDrop(items, items, 'b', 'b').updates).toEqual([])
    expect(finalDrop(items, items, 'b', null).updates).toEqual([])
  })
})

describe('moveCategory', () => {
  it('moves a category to the hovered slot', () => {
    expect(moveCategory(['clothing', 'wig', 'props'], 'props', 'clothing')).toEqual(['props', 'clothing', 'wig'])
    expect(moveCategory(['clothing', 'wig', 'props'], 'clothing', 'props')).toEqual(['wig', 'props', 'clothing'])
  })
})
