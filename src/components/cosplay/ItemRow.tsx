'use client'
/* eslint-disable @next/next/no-img-element */
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Check, ExternalLink, GripVertical, Play, Recycle, Square, Trash2 } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { checkedStatus, elapsedMinutes, formatClock, parseTimer } from '@/lib/data/detail-helpers'
import { safeHref } from '@/lib/safe-href'
import { formatMinutes, formatMoney, itemCost, todayLocal } from '@/lib/domain/progress'
import { frameImageStyle } from '@/lib/domain/image-frame'
import type { ImageFrame, Item, ItemMode, ItemPhoto, ItemStep } from '@/lib/domain/types'
import { ItemSteps } from './ItemSteps'
import { ReferencePhotos } from './ReferencePhotos'
import { getTimerServerSnapshot, getTimerSnapshot, subscribeTimer, writeTimer } from './TimeTracker'

export type ItemRowProps = {
  item: Item
  cosplayId: string
  currency: string
  sortable?: boolean
  /** False during Idea (planning) stage — disables checking off & timers. */
  canProgress?: boolean
  /** True only when cosplay is actively In Progress — enables inline crafting timer on Make items. */
  canCraftTimer?: boolean
  loggedMinutes?: number
  onPatch: (item: Item, patch: { mode?: ItemMode; status?: Item['status']; in_wardrobe?: boolean }) => Promise<void> | void
  onEdit: (item: Item) => void
  onDelete: (item: Item) => void
  onLogTime?: (input: { minutes: number; note: string | null; logged_on: string; item_id: string | null }) => Promise<void>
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
  item, cosplayId, currency, sortable = true, canProgress = true, canCraftTimer = true,
  loggedMinutes = 0, onPatch, onEdit, onDelete, onLogTime,
  steps, onAddStep, onToggleStep, onDeleteStep,
  photos, getPhotoUrl, onAddPhotos, onDeletePhoto, onReorderPhotos, onUpdatePhotoFrame,
}: ItemRowProps) {
  const total = item.price != null ? itemCost(item) : null
  const done = item.status === 'done'
  const thumbUrl = photos[0] ? getPhotoUrl(photos[0]) : item.image_url
  const thumbFrame = photos[0]?.frame
  const [checking, setChecking] = useState(false)
  const [stoppingTimer, setStoppingTimer] = useState(false)

  // Live crafting timer synced with TimeTracker
  const timer = parseTimer(useSyncExternalStore(subscribeTimer, getTimerSnapshot, getTimerServerSnapshot))
  const isMyTimer = timer?.cosplayId === cosplayId && timer?.itemId === item.id
  const otherTimerRunning = Boolean(timer && !isMyTimer)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!isMyTimer) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [isMyTimer])

  function startMyTimer() {
    writeTimer(JSON.stringify({ cosplayId, startedAt: Date.now(), itemId: item.id }))
    setNow(Date.now())
  }

  async function stopMyTimer() {
    if (!isMyTimer || !timer || !onLogTime || stoppingTimer) return
    setStoppingTimer(true)
    try {
      const minutes = elapsedMinutes(timer.startedAt, Date.now())
      await onLogTime({ minutes, note: null, logged_on: todayLocal(), item_id: item.id })
      writeTimer(null)
    } finally {
      setStoppingTimer(false)
    }
  }

  function toggleDone(checked: boolean) {
    if (!canProgress) return
    setChecking(true)
    void Promise.resolve(onPatch(item, { status: checkedStatus(checked) })).finally(() => setChecking(false))
  }

  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled: !sortable,
    data: { type: 'item', category: item.category },
  })

  const canSaveWardrobe = done && item.category !== 'materials'

  return (
    <li
      ref={sortable ? setNodeRef : undefined}
      style={sortable ? { transform: CSS.Translate.toString(transform), transition } : undefined}
      onClick={() => onEdit(item)}
      className={`flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border-2 border-ink/10 bg-white p-3 transition hover:border-lilac/60 ${done ? 'opacity-85' : ''} ${isDragging ? 'relative z-10 opacity-40' : ''}`}
    >
      {sortable && (
        <button
          type="button" ref={setActivatorNodeRef} {...attributes} {...listeners}
          onClick={(e) => e.stopPropagation()}
          aria-label={`Reorder ${item.name}`}
          className="-ml-1 cursor-grab touch-none rounded-lg p-1 text-ink/40 hover:bg-lilac/20 hover:text-ink active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-ink"
        >
          <GripVertical size={18} aria-hidden />
        </button>
      )}
      {canProgress ? (
        <label
          onClick={(e) => e.stopPropagation()}
          className="relative inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center"
        >
          <input
            type="checkbox" checked={done} disabled={checking} onChange={(e) => toggleDone(e.target.checked)}
            aria-label={`Mark ${item.name} done`}
            className="peer h-7 w-7 cursor-pointer appearance-none rounded-full border-2 border-ink/30 bg-white transition checked:border-mint checked:bg-mint hover:border-candy disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
          />
          <Check size={16} strokeWidth={3} aria-hidden className="pointer-events-none absolute text-ink opacity-0 peer-checked:opacity-100" />
        </label>
      ) : (
        <span
          title="Start this cosplay to check off elements"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-ink/20 bg-ink/5 text-[11px]"
          aria-hidden="true"
        >
          💡
        </span>
      )}
      {thumbUrl && (
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-lilac/20">
          <img src={thumbUrl} alt="" referrerPolicy="no-referrer" style={frameImageStyle(thumbFrame)} className="h-full w-full object-cover" />
        </div>
      )}
      <div className="min-w-0 flex-1 basis-40">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`font-display block max-w-full truncate text-left text-lg font-semibold ${done ? 'line-through decoration-2' : ''}`}>
            {item.name}
          </span>
          {item.reused_from_item_id && (
            <span className="rounded-full bg-mint/45 px-2 py-0.5 text-[10px] font-bold">♻️ Reused</span>
          )}
        </div>
        {item.mode === 'make' ? (
          <p className="truncate text-xs text-ink/70">
            ⏱️ {formatMinutes(loggedMinutes)} crafted
            {total != null ? ` · ${formatMoney(total, currency)}` : ''}
          </p>
        ) : (
          <p className="truncate text-xs text-ink/70">
            {total != null
              ? `${formatMoney(item.price ?? 0, currency)}${item.quantity > 1 ? ` × ${item.quantity} = ${formatMoney(total, currency)}` : ''}`
              : item.estimated_price != null
                ? `Budget ${formatMoney(item.estimated_price * item.quantity, currency)}`
                : 'No price yet'}
            {total != null && item.estimated_price != null ? ` (budget ${formatMoney(item.estimated_price * item.quantity, currency)})` : ''}
            {item.store ? ` · ${item.store}` : ''}
          </p>
        )}
      </div>

      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        {item.mode === 'make' && canCraftTimer && onLogTime && (
          isMyTimer ? (
            <button
              type="button"
              disabled={stoppingTimer}
              onClick={() => void stopMyTimer()}
              title="Stop timer and log time for this element"
              className="inline-flex items-center gap-1 rounded-full bg-candy px-2.5 py-1 text-xs font-bold text-ink shadow-xs hover:opacity-90"
            >
              <Square size={12} aria-hidden /> {formatClock(now - (timer?.startedAt ?? now))}
            </button>
          ) : (
            <button
              type="button"
              disabled={otherTimerRunning}
              onClick={startMyTimer}
              title={otherTimerRunning ? 'Another timer is already running' : `Start crafting timer for ${item.name}`}
              className="inline-flex items-center gap-1 rounded-full bg-sky/40 px-2.5 py-1 text-xs font-bold hover:bg-sky/70 disabled:opacity-40"
            >
              <Play size={12} aria-hidden /> Timer
            </button>
          )
        )}

        {canSaveWardrobe && (
          <button
            type="button"
            onClick={() => void onPatch(item, { in_wardrobe: !item.in_wardrobe })}
            title={item.in_wardrobe ? 'Remove from Wardrobe Stash (keeps element on cosplay)' : 'Save to Wardrobe Stash to reuse in future cosplays'}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
              item.in_wardrobe ? 'bg-mint/65 hover:bg-mint/40' : 'bg-ink/10 hover:bg-mint/40'
            }`}
          >
            <Recycle size={12} aria-hidden /> {item.in_wardrobe ? 'In wardrobe' : '+ Wardrobe'}
          </button>
        )}

        {item.mode === 'buy' && safeHref(item.url) && (
          <a href={safeHref(item.url)!} target="_blank" rel="noopener noreferrer" aria-label={`Open ${item.name} link`} className="rounded-full p-2 hover:bg-lilac/20 focus-visible:outline-2 focus-visible:outline-ink">
            <ExternalLink size={16} aria-hidden />
          </a>
        )}
        <button type="button" onClick={() => onDelete(item)} aria-label={`Delete ${item.name}`} className="rounded-full p-2 text-red-600 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-ink">
          <Trash2 size={16} aria-hidden />
        </button>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex w-full cursor-default flex-col gap-1 ${sortable ? 'pl-9' : 'pl-2'}`}
      >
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
