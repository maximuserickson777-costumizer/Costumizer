import { moveItem, type OrderUpdate } from './item-order'
import { ITEM_CATEGORIES, type ItemCategory } from './types'

type Orderable = { id: string; category: ItemCategory; position: number }

/** Drag ids: categories are prefixed so they can't clash with item uuids. */
export const CATEGORY_DRAG_PREFIX = 'cat:'
export const categoryDragId = (c: ItemCategory) => `${CATEGORY_DRAG_PREFIX}${c}`

export function parseCategoryDragId(id: string): ItemCategory | null {
  if (!id.startsWith(CATEGORY_DRAG_PREFIX)) return null
  const c = id.slice(CATEGORY_DRAG_PREFIX.length)
  return ITEM_CATEGORIES.some((x) => x.value === c) ? (c as ItemCategory) : null
}

/** Items of one category in display order (stable: ties keep array order). */
export function itemsIn<T extends Orderable>(items: T[], category: ItemCategory): T[] {
  return items.filter((i) => i.category === category).sort((a, b) => a.position - b.position)
}

/**
 * Items cannot be dragged out of their assigned category, so drag-over never hops categories.
 */
export function dragOverMove<T extends Orderable>(items: T[]): T[] {
  return items
}

/**
 * On drop: only reorders within the active item's own assigned category.
 * Dropping over another category or non-item is a no-op.
 */
export function finalDrop<T extends Orderable>(
  original: T[],
  current: T[],
  activeId: string,
  overId: string | null,
): { items: T[]; updates: OrderUpdate[] } {
  if (!overId || overId === activeId) return { items: original, updates: [] }
  const active = current.find((i) => i.id === activeId)
  if (!active) return { items: original, updates: [] }
  const list = itemsIn(current, active.category)
  const overIdx = list.findIndex((i) => i.id === overId)
  if (overIdx === -1) return { items: original, updates: [] }
  return moveItem(original, activeId, active.category, overIdx)
}

/** Reorder a category list: move `active` to where `over` is. */
export function moveCategory(order: ItemCategory[], active: ItemCategory, over: ItemCategory): ItemCategory[] {
  const from = order.indexOf(active)
  const to = order.indexOf(over)
  if (from === -1 || to === -1 || from === to) return order
  const next = [...order]
  next.splice(from, 1)
  next.splice(to, 0, active)
  return next
}
