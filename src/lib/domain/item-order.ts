import { ITEM_CATEGORIES } from './types'
import type { ItemCategory } from './types'

export type OrderUpdate = { id: string; category: ItemCategory; position: number }
type Orderable = { id: string; category: ItemCategory; position: number }

const DEFAULT_ORDER = ITEM_CATEGORIES.map((c) => c.value)

/** Saved order first (ignoring unknown/absent), then remaining present categories in default order. */
export function orderCategories(
  category_order: string[] | null,
  present: ItemCategory[],
): ItemCategory[] {
  const want = new Set(present)
  const out: ItemCategory[] = []
  for (const c of category_order ?? []) {
    if (want.has(c as ItemCategory) && !out.includes(c as ItemCategory)) out.push(c as ItemCategory)
  }
  for (const c of DEFAULT_ORDER) if (want.has(c) && !out.includes(c)) out.push(c)
  return out
}

/**
 * Move an item to `toCategory` at `toIndex` (index among that category's other items, clamped).
 * Returns the new item list plus row updates for every item whose category/position changed
 * in the affected categories (positions renumbered 0..n).
 */
export function moveItem<T extends Orderable>(
  items: T[],
  itemId: string,
  toCategory: ItemCategory,
  toIndex: number,
): { items: T[]; updates: OrderUpdate[] } {
  const moving = items.find((i) => i.id === itemId)
  if (!moving) return { items, updates: [] }
  const fromCategory = moving.category

  const sortedIn = (cat: ItemCategory) =>
    items.filter((i) => i.category === cat && i.id !== itemId)
      .sort((a, b) => a.position - b.position)

  const target = sortedIn(toCategory)
  const idx = Math.max(0, Math.min(toIndex, target.length))
  target.splice(idx, 0, { ...moving, category: toCategory })

  const next = new Map<string, T>()
  const updates: OrderUpdate[] = []
  const renumber = (list: T[], cat: ItemCategory) =>
    list.forEach((it, position) => {
      const prev = items.find((i) => i.id === it.id)!
      next.set(it.id, { ...it, category: cat, position })
      if (prev.category !== cat || prev.position !== position) updates.push({ id: it.id, category: cat, position })
    })
  renumber(target, toCategory)
  if (fromCategory !== toCategory) renumber(sortedIn(fromCategory), fromCategory)

  return { items: items.map((i) => next.get(i.id) ?? i), updates }
}
