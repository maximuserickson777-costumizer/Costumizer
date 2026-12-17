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

/** Category the drag is hovering: a category group itself, or the group of the hovered item. */
function targetCategory(items: Orderable[], overId: string): ItemCategory | null {
  return parseCategoryDragId(overId) ?? items.find((i) => i.id === overId)?.category ?? null
}

/**
 * While dragging: when the active item hovers a different category (its group or one of its items),
 * move it there (before the hovered item, or at the end of the group). Returns the same array when nothing changes.
 */
export function dragOverMove<T extends Orderable>(items: T[], activeId: string, overId: string): T[] {
  const active = items.find((i) => i.id === activeId)
  const to = targetCategory(items, overId)
  if (!active || !to || to === active.category || overId === activeId) return items
  const target = itemsIn(items, to)
  const overIdx = target.findIndex((i) => i.id === overId)
  return moveItem(items, activeId, to, overIdx === -1 ? target.length : overIdx).items
}

/**
 * On drop: `current` is the in-drag list (the item may already sit in its new category).
 * Resolves the final category + index and diffs against `original` to get the rows to save.
 */
export function finalDrop<T extends Orderable>(
  original: T[],
  current: T[],
  activeId: string,
  overId: string | null,
): { items: T[]; updates: OrderUpdate[] } {
  const active = current.find((i) => i.id === activeId)
  if (!active) return { items: original, updates: [] }
  const list = itemsIn(current, active.category)
  const oldIndex = list.findIndex((i) => i.id === activeId)
  const overIdx = overId ? list.findIndex((i) => i.id === overId) : -1
  return moveItem(original, activeId, active.category, overIdx === -1 ? oldIndex : overIdx)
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
