'use client'

import {
  closestCenter, DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor,
  useSensor, useSensors, type Announcements, type CollisionDetection, type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import { useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { categoryDragId, finalDrop, itemsIn, moveCategory, parseCategoryDragId } from '@/lib/domain/item-dnd'
import { orderCategories, type OrderUpdate } from '@/lib/domain/item-order'
import { ITEM_CATEGORIES, type Item, type ItemCategory, type ItemMode, type ItemPhoto, type ItemStep } from '@/lib/domain/types'
import { ItemRow, type ItemRowProps } from './ItemRow'

export type ItemGroupBy = 'category' | 'mode'

type RowHandlers = Omit<ItemRowProps, 'item' | 'steps' | 'photos' | 'sortable' | 'loggedMinutes'>

export type ItemListProps = RowHandlers & {
  items: Item[]
  groupBy: ItemGroupBy
  categoryOrder: string[] | null
  stepsByItem: Record<string, ItemStep[]>
  photosByItem: Record<string, ItemPhoto[]>
  minutesByItem?: Record<string, number>
  onReorderItems: (next: Item[], updates: OrderUpdate[]) => void
  onReorderCategories: (order: ItemCategory[]) => void
}

const NO_STEPS: ItemStep[] = []
const NO_PHOTOS: ItemPhoto[] = []
const catMeta = (c: ItemCategory) => ITEM_CATEGORIES.find((x) => x.value === c)!
const MODE_GROUPS: { key: ItemMode; label: string }[] = [
  { key: 'buy', label: 'Buy' },
  { key: 'make', label: 'Make' },
]

/** Items only collide with items in their own assigned category; categories only collide with categories. */
const collision: CollisionDetection = (args) => {
  const type = args.active.data.current?.type
  if (type === 'category') {
    return closestCenter({
      ...args,
      droppableContainers: args.droppableContainers.filter((c) => c.data.current?.type === 'category'),
    })
  }
  const activeCategory = args.active.data.current?.category
  return closestCenter({
    ...args,
    droppableContainers: args.droppableContainers.filter(
      (c) => c.data.current?.type === 'item' && c.data.current?.category === activeCategory,
    ),
  })
}

export function ItemList({
  items, groupBy, categoryOrder, stepsByItem, photosByItem, minutesByItem,
  onReorderItems, onReorderCategories, ...row
}: ItemListProps) {
  const dndId = useId()
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const [drag, setDrag] = useState<{ id: string; kind: 'item' | 'category' } | null>(null)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const dragRef = useRef<typeof drag>(null)
  const setDragState = (d: typeof drag) => { dragRef.current = d; setDrag(d) }
  const toggleGroup = (key: string) => setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }))

  const present = useMemo(() => [...new Set(items.map((i) => i.category))], [items])
  const cats = orderCategories(categoryOrder, present)

  if (items.length === 0) {
    return <p className="rounded-2xl bg-lilac/15 p-4 text-center text-ink/70">No elements yet — add the first thing you need for this cosplay 🧵</p>
  }

  if (groupBy === 'mode') {
    return (
      <div className="flex flex-col gap-5">
        {MODE_GROUPS.map(({ key, label }) => {
          const groupItems = items.filter((i) => i.mode === key)
          if (groupItems.length === 0) return null
          const done = groupItems.filter((i) => i.status === 'done').length
          const isCollapsed = Boolean(collapsed[`mode:${key}`])
          return (
            <section key={key} aria-label={label} className="rounded-2xl">
              <button
                type="button"
                aria-expanded={!isCollapsed}
                onClick={() => toggleGroup(`mode:${key}`)}
                className="font-display mb-2 flex items-center gap-2 text-lg font-semibold hover:opacity-80"
              >
                <span aria-hidden="true" className={`inline-block text-sm transition-transform ${isCollapsed ? '-rotate-90' : ''}`}>▾</span>
                {label}
                <span className="rounded-full bg-lilac/25 px-2 py-0.5 text-xs">{done}/{groupItems.length}</span>
              </button>
              {!isCollapsed && (
                <ul className="flex flex-col gap-2">
                  {groupItems.map((item) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      sortable={false}
                      loggedMinutes={minutesByItem?.[item.id] ?? 0}
                      steps={stepsByItem[item.id] ?? NO_STEPS}
                      photos={photosByItem[item.id] ?? NO_PHOTOS}
                      {...row}
                    />
                  ))}
                </ul>
              )}
            </section>
          )
        })}
      </div>
    )
  }

  const nameOf = (id: string | number) => {
    const c = parseCategoryDragId(String(id))
    if (c) return `${catMeta(c).label} category`
    return items.find((i) => i.id === id)?.name ?? 'element'
  }
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) => (over ? `${nameOf(active.id)} is over ${nameOf(over.id)}.` : `${nameOf(active.id)} is no longer over a drop spot.`),
    onDragEnd: ({ active, over }) => (over ? `${nameOf(active.id)} was dropped at ${nameOf(over.id)}.` : `${nameOf(active.id)} was dropped.`),
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled.`,
  }

  function onDragStart({ active }: DragStartEvent) {
    const kind = parseCategoryDragId(String(active.id)) ? 'category' : 'item'
    setDragState({ id: String(active.id), kind })
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const d = dragRef.current
    setDragState(null)
    if (!d || !over) return
    if (d.kind === 'category') {
      const from = parseCategoryDragId(String(active.id))
      const to = parseCategoryDragId(String(over.id))
      if (from && to && from !== to) onReorderCategories(moveCategory(cats, from, to))
      return
    }
    const { items: next, updates } = finalDrop(items, items, String(active.id), String(over.id))
    if (updates.length) onReorderItems(next, updates)
  }

  const activeItem = drag?.kind === 'item' ? items.find((i) => i.id === drag.id) : undefined
  const activeCat = drag?.kind === 'category' ? parseCategoryDragId(drag.id) : null

  return (
    <DndContext
      id={dndId} sensors={sensors} collisionDetection={collision} accessibility={{ announcements }}
      onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragState(null)}
    >
      <SortableContext items={cats.map(categoryDragId)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-col gap-5">
          {cats.map((c) => {
            const groupItems = itemsIn(items, c)
            const done = groupItems.filter((i) => i.status === 'done').length
            const isCollapsed = Boolean(collapsed[c])
            return (
              <CategoryGroup
                key={c}
                category={c}
                count={`${done}/${groupItems.length}`}
                collapsed={isCollapsed}
                onToggle={() => toggleGroup(c)}
              >
                {!isCollapsed && (
                  <SortableContext items={groupItems.map((i) => i.id)} strategy={verticalListSortingStrategy}>
                    <ul className="flex min-h-12 flex-col gap-2">
                      {groupItems.map((item) => (
                        <ItemRow
                          key={item.id}
                          item={item}
                          sortable
                          loggedMinutes={minutesByItem?.[item.id] ?? 0}
                          steps={stepsByItem[item.id] ?? NO_STEPS}
                          photos={photosByItem[item.id] ?? NO_PHOTOS}
                          {...row}
                        />
                      ))}
                    </ul>
                  </SortableContext>
                )}
              </CategoryGroup>
            )
          })}
        </div>
      </SortableContext>
      <DragOverlay dropAnimation={null}>
        {activeItem ? (
          <div className="font-display flex items-center gap-2 rounded-2xl border-2 border-lilac bg-white p-3 text-lg font-semibold shadow-lg">
            <GripVertical size={18} aria-hidden /> {activeItem.name}
          </div>
        ) : activeCat ? (
          <div className="font-display flex items-center gap-2 rounded-2xl border-2 border-lilac bg-white p-3 text-lg font-semibold shadow-lg">
            <GripVertical size={18} aria-hidden /> {catMeta(activeCat).label}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}

function CategoryGroup({
  category,
  count,
  collapsed,
  onToggle,
  children,
}: {
  category: ItemCategory
  count: string
  collapsed: boolean
  onToggle: () => void
  children: ReactNode
}) {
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
      <div className="mb-2 flex items-center gap-1">
        <button
          type="button" ref={setActivatorNodeRef} {...attributes} {...listeners}
          aria-label={`Reorder ${meta.label} category`}
          className="cursor-grab touch-none rounded-lg p-1 text-ink/40 hover:bg-lilac/20 hover:text-ink active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-ink"
        >
          <GripVertical size={18} aria-hidden />
        </button>
        <button
          type="button"
          aria-expanded={!collapsed}
          onClick={onToggle}
          className="font-display flex flex-1 items-center gap-2 rounded-xl px-1.5 py-0.5 text-left text-lg font-semibold hover:bg-lilac/15"
        >
          <span aria-hidden="true" className={`inline-block text-sm transition-transform ${collapsed ? '-rotate-90' : ''}`}>▾</span>
          {meta.label}
          <span className="rounded-full bg-lilac/25 px-2 py-0.5 text-xs">{count}</span>
        </button>
      </div>
      {children}
    </section>
  )
}
