import { ITEM_CATEGORIES, type Item } from '@/lib/domain/types'
import { ItemRow, type ItemRowProps } from './ItemRow'

export type ItemListProps = Omit<ItemRowProps, 'item'> & { items: Item[] }

export function ItemList({ items, ...rowProps }: ItemListProps) {
  if (items.length === 0) {
    return <p className="rounded-2xl bg-lilac/15 p-4 text-center text-ink/70">No items yet — add the first thing you need for this cosplay 🧵</p>
  }
  const groups = ITEM_CATEGORIES
    .map((c) => ({ ...c, items: items.filter((i) => i.category === c.value) }))
    .filter((g) => g.items.length > 0)
  return (
    <div className="flex flex-col gap-5">
      {groups.map((g) => {
        const done = g.items.filter((i) => i.status === 'done').length
        return (
          <section key={g.value} aria-label={g.label}>
            <h3 className="font-display mb-2 flex items-center gap-2 text-lg font-semibold">
              <span aria-hidden="true">{g.emoji}</span> {g.label}
              <span className="rounded-full bg-lilac/25 px-2 py-0.5 text-xs">{done}/{g.items.length}</span>
            </h3>
            <ul className="flex flex-col gap-2">
              {g.items.map((item) => <ItemRow key={item.id} item={item} {...rowProps} />)}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
