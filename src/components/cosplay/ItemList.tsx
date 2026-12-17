'use client'

import {
  closestCenter, DndContext, DragOverlay, KeyboardSensor, MouseSensor, pointerWithin, TouchSensor,
  useSensor, useSensors, type Announcements, type CollisionDetection, type DragEndEvent, type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import { useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { categoryDragId, dragOverMove, finalDrop, itemsIn, moveCategory, parseCategoryDragId } from '@/lib/domain/item-dnd'
import { orderCategories, type OrderUpdate } from '@/lib/domain/item-order'
import { ITEM_CATEGORIES, type Item, type ItemCategory, type ItemStep } from '@/lib/domain/types'
import { ItemRow, type ItemRowProps } from './ItemRow'

type RowHandlers = Omit<ItemRowProps, 'item' | 'steps'>

export type ItemListProps = RowHandlers & {
  items: Item[]
  categoryOrder: string[] | null
  stepsByItem: Record<string, ItemStep[]>
  onReorderItems: (next: Item[], updates: OrderUpdate[]) => void
  onReorderCategories: (order: ItemCategory[]) => void
}

const NO_STEPS: ItemStep[] = []
const catMeta = (c: ItemCategory) => ITEM_CATEGORIES.find((x) => x.value === c)!

/** Items in drop-target categories win over the category box; keyboard drags fall back to closestCenter. */
const collision: CollisionDetection = (args) => {
  const type = args.active.data.current?.type
  const ofType = (t: string) => args.droppableContainers.filter((c) => c.data.current?.type === t)
  if (type === 'category') return closestCenter({ ...args, droppableContainers: ofType('category') })
  const hits = pointerWithin(args)
  const itemHits = hits.filter((h) => !String(h.id).startsWith('cat:'))
  if (itemHits.length) return itemHits
  if (hits.length) return hits
  return closestCenter({ ...args, droppableContainers: ofType('item') })
}

export function ItemList({ items, categoryOrder, stepsByItem, onReorderItems, onReorderCategories, ...row }: ItemListProps) {
  const dndId = useId()
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  // While an item is being dragged we work on a local copy so it can hop between categories.
  const [drag, setDrag] = useState<{ id: string; kind: 'item' | 'category'; items: Item[]; cats: ItemCategory[] } | null>(null)
  const dragRef = useRef<typeof drag>(null) // source of truth for event handlers (render closures can be stale)
  const setDragState = (d: typeof drag) => { dragRef.current = d; setDrag(d) }
  const shown = drag?.items ?? items

  const present = useMemo(() => {
    const set = new Set(shown.map((i) => i.category))
    drag?.cats.forEach((c) => set.add(c)) // keep emptied groups visible mid-drag
    return [...set]
  }, [shown, drag])
  const cats = orderCategories(categoryOrder, present)

  if (items.length === 0) {
    return <p className="rounded-2xl bg-lilac/15 p-4 text-center text-ink/70">No items yet — add the first thing you need for this cosplay 🧵</p>
  }

  const nameOf = (id: string | number) => {
    const c = parseCategoryDragId(String(id))
    if (c) return `${catMeta(c).label} category`
    return items.find((i) => i.id === id)?.name ?? 'item'
  }
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) => (over ? `${nameOf(active.id)} is over ${nameOf(over.id)}.` : `${nameOf(active.id)} is no longer over a drop spot.`),
    onDragEnd: ({ active, over }) => (over ? `${nameOf(active.id)} was dropped at ${nameOf(over.id)}.` : `${nameOf(active.id)} was dropped.`),
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled.`,
  }

  function onDragStart({ active }: DragStartEvent) {
    const kind = parseCategoryDragId(String(active.id)) ? 'category' : 'item'
    setDragState({ id: String(active.id), kind, items, cats: [...new Set(items.map((i) => i.category))] })
  }

  function onDragOver({ active, over }: DragOverEvent) {
    const d = dragRef.current
    if (!over || d?.kind !== 'item') return
    const next = dragOverMove(d.items, String(active.id), String(over.id))
    if (next !== d.items) setDragState({ ...d, items: next })
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const d = dragRef.current
    setDragState(null)
    if (!d || !over) return
    if (d.kind === 'category') {
      const from = parseCategoryDragId(String(active.id))
      const to = over ? parseCategoryDragId(String(over.id)) : null
      if (from && to && from !== to) onReorderCategories(moveCategory(cats, from, to))
      return
    }
    const { items: next, updates } = finalDrop(items, d.items, String(active.id), over ? String(over.id) : null)
    if (updates.length) onReorderItems(next, updates)
  }

  const activeItem = drag?.kind === 'item' ? shown.find((i) => i.id === drag.id) : undefined
  const activeCat = drag?.kind === 'category' ? parseCategoryDragId(drag.id) : null

  return (
    <DndContext
      id={dndId} sensors={sensors} collisionDetection={collision} accessibility={{ announcements }}
      onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={() => setDragState(null)}
    >
      <SortableContext items={cats.map(categoryDragId)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-col gap-5">
          {cats.map((c) => {
            const groupItems = itemsIn(shown, c)
            const done = groupItems.filter((i) => i.status === 'done').length
            return (
              <CategoryGroup key={c} category={c} count={`${done}/${groupItems.length}`}>
                <SortableContext items={groupItems.map((i) => i.id)} strategy={verticalListSortingStrategy}>
                  <ul className="flex min-h-12 flex-col gap-2">
                    {groupItems.map((item) => (
                      <ItemRow key={item.id} item={item} steps={stepsByItem[item.id] ?? NO_STEPS} {...row} />
                    ))}
                    {groupItems.length === 0 && (
                      <li className="rounded-2xl border-2 border-dashed border-lilac/60 p-3 text-center text-sm text-ink/60">Drop here ✨</li>
                    )}
                  </ul>
                </SortableContext>
              </CategoryGroup>
            )
          })}
        </div>
      </SortableContext>
      <DragOverlay dropAnimation={null}>
        {activeItem ? (
          <div className="font-display flex items-center gap-2 rounded-2xl border-2 border-lilac bg-white p-3 text-lg font-semibold shadow-lg">
            <GripVertical size={18} aria-hidden /> <span aria-hidden="true">{catMeta(activeItem.category).emoji}</span> {activeItem.name}
          </div>
        ) : activeCat ? (
          <div className="font-display flex items-center gap-2 rounded-2xl border-2 border-lilac bg-white p-3 text-lg font-semibold shadow-lg">
            <GripVertical size={18} aria-hidden /> <span aria-hidden="true">{catMeta(activeCat).emoji}</span> {catMeta(activeCat).label}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}

function CategoryGroup({ category, count, children }: { category: ItemCategory; count: string; children: ReactNode }) {
  const meta = catMeta(category)
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: categoryDragId(category), data: { type: 'category' },
  })
  return (
    <section
      ref={setNodeRef} aria-label={meta.label}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`rounded-2xl ${isDragging ? 'opacity-40' : ''}`}
    >
      <h3 className="font-display mb-2 flex items-center gap-2 text-lg font-semibold">
        <button
          type="button" ref={setActivatorNodeRef} {...attributes} {...listeners}
          aria-label={`Reorder ${meta.label} category`}
          className="cursor-grab touch-none rounded-lg p-1 text-ink/40 hover:bg-lilac/20 hover:text-ink active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-ink"
        >
          <GripVertical size={18} aria-hidden />
        </button>
        <span aria-hidden="true">{meta.emoji}</span> {meta.label}
        <span className="rounded-full bg-lilac/25 px-2 py-0.5 text-xs">{count}</span>
      </h3>
      {children}
    </section>
  )
}
