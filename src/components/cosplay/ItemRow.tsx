'use client'
/* eslint-disable @next/next/no-img-element */
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Check, ExternalLink, GripVertical, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { checkedStatus } from '@/lib/data/detail-helpers'
import { safeHref } from '@/lib/safe-href'
import { daysUntil, formatMinutes, formatMoney, itemCost } from '@/lib/domain/progress'
import { frameImageStyle } from '@/lib/domain/image-frame'
import type { ImageFrame, Item, ItemMode, ItemPhoto, ItemStep } from '@/lib/domain/types'
import { ItemSteps } from './ItemSteps'
import { ReferencePhotos } from './ReferencePhotos'

export type ItemRowProps = {
  item: Item
  currency: string
  sortable?: boolean
  loggedMinutes?: number
  onPatch: (item: Item, patch: { mode?: ItemMode; status?: Item['status'] }) => Promise<void> | void
  onEdit: (item: Item) => void
  onDelete: (item: Item) => void
  steps: ItemStep[]
  onAddStep: (item: Item, title: string) => Promise<void>
  onToggleStep: (step: ItemStep) => void
  onDeleteStep: (step: ItemStep) => void
  photos: ItemPhoto[]
  getPhotoUrl: (photo: { storage_path: string }) => string
  onAddPhotos: (item: Item, files: File[]) => Promise<void>
  onDeletePhoto: (photo: ItemPhoto) => void
  onReorderPhotos: (item: Item, next: ItemPhoto[], updates: { id: string; position: number }[]) => void
  onUpdatePhotoFrame: (photo: ItemPhoto, frame: ImageFrame) => Promise<void> | void
}

export function ItemRow({
  item, currency, sortable = true, loggedMinutes = 0, onPatch, onEdit, onDelete,
  steps, onAddStep, onToggleStep, onDeleteStep,
  photos, getPhotoUrl, onAddPhotos, onDeletePhoto, onReorderPhotos, onUpdatePhotoFrame,
}: ItemRowProps) {
  const total = item.price != null ? itemCost(item) : null
  const done = item.status === 'done'
  const thumbUrl = photos[0] ? getPhotoUrl(photos[0]) : item.image_url
  const thumbFrame = photos[0]?.frame
  const [checking, setChecking] = useState(false)
  function toggleDone(checked: boolean) {
    setChecking(true)
    void Promise.resolve(onPatch(item, { status: checkedStatus(checked) })).finally(() => setChecking(false))
  }
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled: !sortable,
    data: { type: 'item', category: item.category },
  })
  return (
    <li
      ref={sortable ? setNodeRef : undefined}
      style={sortable ? { transform: CSS.Translate.toString(transform), transition } : undefined}
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border-2 border-ink/10 bg-white p-3 ${done ? 'opacity-80' : ''} ${isDragging ? 'relative z-10 opacity-40' : ''}`}
    >
      {sortable && (
        <button
          type="button" ref={setActivatorNodeRef} {...attributes} {...listeners}
          aria-label={`Reorder ${item.name}`}
          className="-ml-1 cursor-grab touch-none rounded-lg p-1 text-ink/40 hover:bg-lilac/20 hover:text-ink active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-ink"
        >
          <GripVertical size={18} aria-hidden />
        </button>
      )}
      <label className="relative inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center">
        <input
          type="checkbox" checked={done} disabled={checking} onChange={(e) => toggleDone(e.target.checked)}
          aria-label={`Mark ${item.name} done`}
          className="peer h-7 w-7 cursor-pointer appearance-none rounded-full border-2 border-ink/30 bg-white transition checked:border-mint checked:bg-mint hover:border-candy disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
        />
        <Check size={16} strokeWidth={3} aria-hidden className="pointer-events-none absolute text-ink opacity-0 peer-checked:opacity-100" />
      </label>
      {thumbUrl && (
        <button
          type="button"
          onClick={() => onEdit(item)}
          aria-label={`Edit ${item.name}`}
          className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl bg-lilac/20 transition hover:ring-2 hover:ring-lilac focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
        >
          <img src={thumbUrl} alt="" referrerPolicy="no-referrer" style={frameImageStyle(thumbFrame)} className="h-full w-full object-cover" />
        </button>
      )}
      <div className="min-w-0 flex-1 basis-40">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onEdit(item)}
            aria-label={`Edit ${item.name}`}
            className={`font-display block max-w-full cursor-pointer truncate text-left text-lg font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-ink ${done ? 'line-through decoration-2' : ''}`}
          >
            {item.name}
          </button>
          {item.reused_from_item_id && (
            <span className="rounded-full bg-mint/45 px-2 py-0.5 text-[10px] font-bold">♻️ Wardrobe</span>
          )}
          {item.expires_on && (() => {
            const d = daysUntil(item.expires_on)
            const cls = d < 0 ? 'bg-red-100 text-red-700' : d <= 30 ? 'bg-butter/70' : 'bg-ink/10'
            return (
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${cls}`}>
                {d < 0 ? '⚠️ Expired' : `⏳ Exp ${item.expires_on}`}
              </span>
            )
          })()}
        </div>
        <p className="truncate text-xs text-ink/70">
          {total != null
            ? `${formatMoney(item.price ?? 0, currency)}${item.quantity > 1 ? ` × ${item.quantity}` : ''}${(item.shipping_cost ?? 0) > 0 ? ` + ${formatMoney(item.shipping_cost ?? 0, currency)} ship` : ''}${item.quantity > 1 || (item.shipping_cost ?? 0) > 0 ? ` = ${formatMoney(total, currency)}` : ''}`
            : item.estimated_price != null
              ? `Est. ${formatMoney(item.estimated_price * item.quantity + (item.shipping_cost ?? 0), currency)}`
              : 'No price yet'}
          {total != null && item.estimated_price != null ? ` (est. ${formatMoney(item.estimated_price * item.quantity, currency)})` : ''}
          {item.store ? ` · ${item.store}` : ''}
          {loggedMinutes > 0 ? ` · ⏱️ ${formatMinutes(loggedMinutes)}` : ''}
        </p>
      </div>
      <div className="flex items-center gap-1">
        {safeHref(item.url) && (
          <a href={safeHref(item.url)!} target="_blank" rel="noopener noreferrer" aria-label={`Open ${item.name} link`} className="rounded-full p-2 hover:bg-lilac/20 focus-visible:outline-2 focus-visible:outline-ink">
            <ExternalLink size={16} aria-hidden />
          </a>
        )}
        <button type="button" onClick={() => onDelete(item)} aria-label={`Delete ${item.name}`} className="rounded-full p-2 text-red-600 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-ink">
          <Trash2 size={16} aria-hidden />
        </button>
      </div>
      <div className={`flex w-full flex-col gap-1 ${sortable ? 'pl-9' : 'pl-2'}`}>
        <ItemSteps
          itemName={item.name} steps={steps}
          onAdd={(title) => onAddStep(item, title)} onToggle={onToggleStep} onDelete={onDeleteStep}
        />
        <ReferencePhotos
          variant="compact"
          ownerLabel={item.name}
          photos={photos}
          getUrl={getPhotoUrl}
          onAdd={(files) => onAddPhotos(item, files)}
          onDelete={onDeletePhoto}
          onReorder={(next, updates) => onReorderPhotos(item, next, updates)}
          onUpdateFrame={onUpdatePhotoFrame}
        />
      </div>
    </li>
  )
}
