'use client'

import Link from 'next/link'
import { useId, useState } from 'react'
import { Archive, ArchiveRestore, Pencil, Trash2 } from 'lucide-react'
import { BudgetBar } from '@/components/ui/BudgetBar'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { ProgressRing } from '@/components/ui/ProgressRing'
import {
  budgetRemaining, daysUntil, estimatedTotal, formatMinutes, formatMoney, minutesSpent, progressPercent, spent,
} from '@/lib/domain/progress'
import type { Cosplay, Item, TimeLog } from '@/lib/domain/types'
import { CosplayCover } from './CosplayCover'
import { CosplayForm } from './CosplayForm'
import { STATUS_LABELS } from './CosplayCard'

export type CosplayHeaderProps = {
  cosplay: Cosplay
  coverUrl: string | null
  items: Pick<Item, 'price' | 'quantity' | 'status'>[]
  logs: Pick<TimeLog, 'minutes'>[]
  currency: string
  busy: boolean
  onStart: () => void
  onComplete: () => void
  onReopen: () => void
  onToggleFavourite: () => void
  onSetBudget: () => void
  onToggleArchive: () => void
  onSaved: (c: Cosplay) => void
  onDelete: () => Promise<void> | void
  onCoverFile: (file: File) => void
}

const STATUS_STYLES = { planning: 'bg-butter/60', in_progress: 'bg-sky/60', completed: 'bg-mint/70' } as const

export function CosplayHeader(p: CosplayHeaderProps) {
  const { cosplay: c } = p
  const coverInput = useId()
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const pct = progressPercent(p.items, c.status)
  const total = spent(p.items)
  const est = estimatedTotal(p.items)
  const left = budgetRemaining(c.budget, total)
  const days = c.deadline ? daysUntil(c.deadline) : null
  const urgent = days !== null && days < 14 && c.status !== 'completed'
  const accent = c.color ?? undefined

  return (
    <header className="sticker !transform-none overflow-hidden" style={accent ? { borderColor: accent } : undefined}>
      <div className="flex flex-col gap-5 p-5 sm:flex-row">
        <div className="relative mx-auto h-40 w-40 shrink-0 overflow-hidden rounded-3xl border-2 border-ink/10 sm:mx-0">
          <CosplayCover url={p.coverUrl} name={c.character_name} />
          <label
            htmlFor={coverInput}
            className="absolute inset-x-0 bottom-0 cursor-pointer bg-ink/60 py-1 text-center text-xs font-semibold text-white focus-within:bg-ink/80 hover:bg-ink/75"
          >
            📸 Change cover
          </label>
          <input
            id={coverInput} type="file" accept="image/*" className="sr-only"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) p.onCoverFile(f); e.target.value = '' }}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div>
            <Link href="/cosplays" className="text-sm font-semibold underline">← All cosplays</Link>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="font-display break-words text-3xl font-bold">{c.character_name}</h1>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_STYLES[c.status]}`}>{STATUS_LABELS[c.status]}</span>
              {c.is_archived && <span className="rounded-full bg-ink/10 px-3 py-1 text-xs font-bold">📦 Archived</span>}
            </div>
            <p className="text-ink/70">{[c.series, c.variant].filter(Boolean).join(' · ') || 'No series yet'}</p>
            {(c.started_at || c.finished_at) && (
              <p className="text-xs text-ink/60">
                {c.started_at && <>Started {c.started_at}</>}{c.started_at && c.finished_at && ' · '}{c.finished_at && <>Finished {c.finished_at}</>}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {c.status === 'planning' && <Button onClick={p.onStart} disabled={p.busy}>Start cosplay ✂️</Button>}
            {c.status === 'in_progress' && <Button onClick={p.onComplete} disabled={p.busy}>Mark complete 🎉</Button>}
            {c.status === 'completed' && <Button variant="secondary" onClick={p.onReopen} disabled={p.busy}>Reopen</Button>}
            <Button variant="ghost" size="sm" onClick={p.onToggleFavourite} aria-pressed={c.is_favourite}>
              <span aria-hidden="true">{c.is_favourite ? '⭐' : '☆'}</span> {c.is_favourite ? 'Unfavourite' : 'Favourite'}
            </Button>
            <Button variant="ghost" size="sm" onClick={p.onToggleArchive}>
              {c.is_archived ? <ArchiveRestore size={16} aria-hidden /> : <Archive size={16} aria-hidden />} {c.is_archived ? 'Unarchive' : 'Archive'}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)}><Pencil size={16} aria-hidden /> Edit</Button>
            <Button variant="danger" size="sm" onClick={() => setConfirming(true)}><Trash2 size={16} aria-hidden /> Delete</Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 border-t-2 border-ink/10 bg-white/60 p-5 sm:grid-cols-[auto_1fr_auto]">
        <div className="flex items-center gap-3">
          <ProgressRing value={pct} size={84} stroke={10} color={accent}>{pct}%</ProgressRing>
          <div className="text-sm">
            <p className="font-display text-lg font-semibold">Progress</p>
            <p className="text-ink/70">{p.items.filter((i) => i.status === 'done').length} of {p.items.length} items</p>
          </div>
        </div>
        <div className="flex flex-col justify-center gap-1">
          <BudgetBar spent={total} budget={c.budget ?? 0} currency={p.currency} />
          {c.budget === null && (
            <Button variant="secondary" size="sm" onClick={p.onSetBudget} className="self-start">Set a budget 💰</Button>
          )}
          <p className="text-xs text-ink/70">
            Estimated total {formatMoney(est, p.currency)}
            {left !== null && <> · {left >= 0 ? `${formatMoney(left, p.currency)} left` : `${formatMoney(-left, p.currency)} over`}</>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <span className="rounded-full bg-lilac/25 px-3 py-1">⏱️ {formatMinutes(minutesSpent(p.logs))}</span>
          {days !== null && (
            <span className={`rounded-full px-3 py-1 ${urgent ? 'bg-red-100 text-red-700' : 'bg-sky/30'}`}>
              📅 {days < 0 ? `${-days}d overdue` : days === 0 ? 'Due today' : `${days}d left`}
            </span>
          )}
        </div>
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="Edit cosplay">
        <CosplayForm
          currency={p.currency} cosplay={c}
          onSaved={(saved) => { p.onSaved(saved); setEditing(false) }}
          onCancel={() => setEditing(false)}
        />
      </Modal>
      <Modal open={confirming} onClose={() => !deleting && setConfirming(false)} title="Delete this cosplay?">
        <p className="mb-4">
          <strong>{c.character_name}</strong> and all its items, reminders and time logs will be gone for good. Archive it instead if you just want it out of the way.
        </p>
        <div className="flex gap-3">
          <Button
            variant="danger" disabled={deleting}
            onClick={async () => { setDeleting(true); try { await p.onDelete() } finally { setDeleting(false); setConfirming(false) } }}
          >
            {deleting ? 'Deleting…' : 'Yes, delete it'}
          </Button>
          <Button variant="ghost" onClick={() => setConfirming(false)} disabled={deleting}>Keep it</Button>
        </div>
      </Modal>
    </header>
  )
}
