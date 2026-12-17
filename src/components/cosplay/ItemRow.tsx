'use client'
/* eslint-disable @next/next/no-img-element */
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Check, ExternalLink, GripVertical, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { checkedStatus } from '@/lib/data/detail-helpers'
import { safeHref } from '@/lib/safe-href'
import { formatMoney, itemCost, nextItemStatus } from '@/lib/domain/progress'
import { ITEM_CATEGORIES, ITEM_STATUS_LABELS, type Item, type ItemMode, type ItemStep } from '@/lib/domain/types'
import { ItemSteps } from './ItemSteps'
import { ModeToggle } from './ModeToggle'

const STATUS_STYLES = { todo: 'bg-butter/60', in_progress: 'bg-sky/60', done: 'bg-mint/70' } as const
const STATUS_ICON = { todo: '⬜', in_progress: '⏳', done: '✅' } as const

export type ItemRowProps = {
  item: Item
  currency: string
  onPatch: (item: Item, patch: { mode?: ItemMode; status?: Item['status'] }) => Promise<void> | void
  onEdit: (item: Item) => void
  onDelete: (item: Item) => void
  steps: ItemStep[]
  onAddStep: (item: Item, title: string) => Promise<void>
  onToggleStep: (step: ItemStep) => void
  onDeleteStep: (step: ItemStep) => void
}

export function ItemRow({ item, currency, onPatch, onEdit, onDelete, steps, onAddStep, onToggleStep, onDeleteStep }: ItemRowProps) {
  const emoji = ITEM_CATEGORIES.find((c) => c.value === item.category)?.emoji ?? '✨'
  const label = ITEM_STATUS_LABELS[item.mode][item.status]
  const total = item.price != null ? itemCost(item) : null
  const done = item.status === 'done'
  const [checking, setChecking] = useState(false)
  function toggleDone(checked: boolean) {
    setChecking(true)
    void Promise.resolve(onPatch(item, { status: checkedStatus(checked) })).finally(() => setChecking(false))
  }
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id, data: { type: 'item' },
  })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border-2 border-ink/10 bg-white p-3 ${done ? 'opacity-80' : ''} ${isDragging ? 'relative z-10 opacity-40' : ''}`}
    >
      <button
        type="button" ref={setActivatorNodeRef} {...attributes} {...listeners}
        aria-label={`Reorder ${item.name}`}
        className="-ml-1 cursor-grab touch-none rounded-lg p-1 text-ink/40 hover:bg-lilac/20 hover:text-ink active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-ink"
      >
        <GripVertical size={18} aria-hidden />
      </button>
      <label className="relative inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center">
        <input
          type="checkbox" checked={done} disabled={checking} onChange={(e) => toggleDone(e.target.checked)}
          aria-label={`Mark ${item.name} done`}
          className="peer h-7 w-7 cursor-pointer appearance-none rounded-full border-2 border-ink/30 bg-white transition checked:border-mint checked:bg-mint hover:border-candy disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
        />
        <Check size={16} strokeWidth={3} aria-hidden className="pointer-events-none absolute text-ink opacity-0 peer-checked:opacity-100" />
      </label>
      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-lilac/20 text-2xl">
        {item.image_url ? <img src={item.image_url} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : <span aria-hidden="true">{emoji}</span>}
      </div>
      <div className="min-w-0 flex-1 basis-40">
        <p className={`font-display truncate text-lg font-semibold ${done ? 'line-through decoration-2' : ''}`}>{item.name}</p>
        <p className="truncate text-xs text-ink/70">
          {total != null
            ? `${formatMoney(item.price ?? 0, currency)}${item.quantity > 1 ? ` × ${item.quantity} = ${formatMoney(total, currency)}` : ''}`
            : 'No price yet'}
          {item.store ? ` · ${item.store}` : ''}
        </p>
      </div>
      <ModeToggle mode={item.mode} onChange={(mode) => onPatch(item, { mode })} label={`How will you get ${item.name}?`} />
      <button
        type="button"
        onClick={() => onPatch(item, { status: nextItemStatus(item.status) })}
        aria-label={`${item.name}: ${label}. Click to change status`}
        className={`font-display inline-flex min-w-28 items-center justify-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold shadow-[0_2px_0_rgb(59_47_92/0.15)] transition active:translate-y-0.5 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${STATUS_STYLES[item.status]}`}
      >
        <span aria-hidden="true">{STATUS_ICON[item.status]}</span> {label}
      </button>
      <div className="flex items-center gap-1">
        {safeHref(item.url) && (
          <a href={safeHref(item.url)!} target="_blank" rel="noopener noreferrer" aria-label={`Open ${item.name} link`} className="rounded-full p-2 hover:bg-lilac/20 focus-visible:outline-2 focus-visible:outline-ink">
            <ExternalLink size={16} aria-hidden />
          </a>
        )}
        <button type="button" onClick={() => onEdit(item)} aria-label={`Edit ${item.name}`} className="rounded-full p-2 hover:bg-lilac/20 focus-visible:outline-2 focus-visible:outline-ink">
          <Pencil size={16} aria-hidden />
        </button>
        <button type="button" onClick={() => onDelete(item)} aria-label={`Delete ${item.name}`} className="rounded-full p-2 text-red-600 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-ink">
          <Trash2 size={16} aria-hidden />
        </button>
      </div>
      <div className="w-full pl-9">
        <ItemSteps
          itemName={item.name} steps={steps}
          onAdd={(title) => onAddStep(item, title)} onToggle={onToggleStep} onDelete={onDeleteStep}
        />
      </div>
    </li>
  )
}
