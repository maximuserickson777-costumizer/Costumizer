'use client'

import { Trash2 } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { stepsLabel } from '@/lib/data/detail-helpers'
import { stepsProgressPercent } from '@/lib/domain/progress'
import type { ItemStep } from '@/lib/domain/types'

export type ItemStepsProps = {
  itemName: string
  steps: ItemStep[]
  onAdd: (title: string) => Promise<void>
  onToggle: (step: ItemStep) => void
  onDelete: (step: ItemStep) => void
}

/** "▾ Steps (2/5)" disclosure with inline progress bar. */
export function ItemSteps({ itemName, steps, onAdd, onToggle, onDelete }: ItemStepsProps) {
  const panelId = useId()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const pct = stepsProgressPercent(steps)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || busy) return
    setBusy(true)
    try {
      await onAdd(title.trim())
      setTitle('')
    } catch { /* parent toasts; keep the typed text */ } finally {
      setBusy(false)
    }
  }

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((o) => !o)}
          className="rounded-full px-2 py-0.5 text-xs font-semibold text-ink/70 hover:bg-lilac/20 focus-visible:outline-2 focus-visible:outline-ink"
        >
          <span aria-hidden="true" className={`inline-block transition-transform motion-reduce:transition-none ${open ? '' : '-rotate-90'}`}>▾</span>{' '}
          {stepsLabel(steps)}
        </button>
        {steps.length > 0 && (
          <div
            role="progressbar"
            aria-label={`${itemName} steps progress`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            className="h-2 w-24 overflow-hidden rounded-full bg-ink/10"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-lilac to-candy transition-[width] duration-300 motion-reduce:transition-none"
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
      </div>
      {open && (
        <div id={panelId} className="mt-1 rounded-2xl bg-lilac/10 p-2">
          {steps.length === 0 && <p className="px-2 py-1 text-xs text-ink/60">Break {itemName} into little steps — e.g. pattern, cut, sew 🪡</p>}
          <ul className="flex flex-col gap-0.5">
            {steps.map((s) => (
              <li key={s.id} className="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-white/70">
                <input
                  id={`step-${s.id}`} type="checkbox" checked={s.is_done} onChange={() => onToggle(s)}
                  className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--color-candy)]"
                />
                <label htmlFor={`step-${s.id}`} className={`min-w-0 flex-1 cursor-pointer break-words text-sm ${s.is_done ? 'text-ink/50 line-through' : ''}`}>{s.title}</label>
                <button type="button" onClick={() => onDelete(s)} aria-label={`Delete step: ${s.title}`} className="rounded-full p-1 text-red-600 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-ink">
                  <Trash2 size={14} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <form onSubmit={submit} className="mt-1 flex gap-2">
            <input
              aria-label={`New step for ${itemName}`} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a step…" maxLength={200}
              className="min-w-0 flex-1 rounded-xl border-2 border-ink/15 bg-white px-3 py-1 text-sm outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
            />
            <button
              type="submit" disabled={busy || !title.trim()}
              className="font-display rounded-full bg-lilac/40 px-3 py-1 text-sm font-semibold hover:bg-lilac/60 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ink"
            >
              Add
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
