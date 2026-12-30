'use client'

import { Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import type { CosplayFix, FixKind, Item } from '@/lib/domain/types'

export type FixesUpgradesProps = {
  fixes: CosplayFix[]
  items: Item[]
  onAdd: (input: { kind: FixKind; item_id: string | null; title: string; notes: string | null }) => Promise<void>
  onToggle: (fix: CosplayFix) => void
  onDelete: (fix: CosplayFix) => void
}

const KIND_META: Record<FixKind, { label: string; badge: string; placeholder: string }> = {
  fix: { label: 'Fix', badge: 'bg-red-100 text-red-800', placeholder: 'Re-glue the loose gem…' },
  upgrade: { label: 'Upgrade', badge: 'bg-sky/50 text-ink', placeholder: 'Add LEDs or upgrade fabric…' },
  new_item: { label: 'New element', badge: 'bg-mint/60 text-ink', placeholder: 'Matching prop or accessory…' },
}

const KINDS: FixKind[] = ['fix', 'upgrade', 'new_item']

export function FixesUpgrades({ fixes, items, onAdd, onToggle, onDelete }: FixesUpgradesProps) {
  const [kind, setKind] = useState<FixKind>('fix')
  const [itemId, setItemId] = useState<string>('')
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const itemNameById = new Map(items.map((i) => [i.id, i.name]))
  const done = fixes.filter((f) => f.is_done).length

  function selectKind(next: FixKind) {
    setKind(next)
    setError(null)
    if (next === 'new_item') setItemId('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || busy) return
    if (kind === 'fix' && !itemId) {
      setError('Pick an existing element to link this fix to')
      return
    }
    setError(null)
    setBusy(true)
    try {
      await onAdd({
        kind,
        item_id: kind === 'new_item' ? null : (itemId || null),
        title: title.trim(),
        notes: notes.trim() || null,
      })
      setTitle('')
      setNotes('')
      if (kind !== 'fix') setItemId('')
    } catch {
      /* parent toasts; keep typed text */
    } finally {
      setBusy(false)
    }
  }

  const fieldCls = 'rounded-2xl border-2 border-ink/15 bg-white px-4 py-2 text-sm outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30'

  return (
    <section aria-labelledby="fixes-heading" className="sticker !transform-none p-5">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 id="fixes-heading" className="font-display text-2xl">Fixes &amp; upgrades 🔧</h2>
        <span className="rounded-full bg-mint/60 px-3 py-1 text-sm font-bold">{done} of {fixes.length} done</span>
      </div>
      <p className="mb-4 text-sm text-ink/70">
        Track repairs, upgrades, and new additions for future wears — separate from your main elements and progress bar.
      </p>

      <ul className="mb-4 flex flex-col gap-1.5">
        {fixes.length === 0 && (
          <li className="rounded-2xl bg-lilac/15 p-3 text-center text-sm text-ink/70">
            No fixes or upgrades logged yet — note anything you want to tweak before wearing this again! ✨
          </li>
        )}
        {fixes.map((fix) => {
          const meta = KIND_META[fix.kind]
          const linkedName = fix.item_id ? itemNameById.get(fix.item_id) : null
          return (
            <li key={fix.id} className="flex items-start gap-3 rounded-2xl border-2 border-ink/10 bg-white px-3 py-2.5">
              <input
                id={`fix-${fix.id}`}
                type="checkbox"
                checked={fix.is_done}
                onChange={() => onToggle(fix)}
                className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-[var(--color-candy)]"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${meta.badge}`}>{meta.label}</span>
                  {linkedName && (
                    <span className="rounded-full bg-lilac/25 px-2.5 py-0.5 text-xs font-semibold text-ink/80">
                      ↳ {linkedName}
                    </span>
                  )}
                </div>
                <label
                  htmlFor={`fix-${fix.id}`}
                  className={`mt-1 block cursor-pointer break-words font-semibold ${fix.is_done ? 'text-ink/50 line-through' : ''}`}
                >
                  {fix.title}
                </label>
                {fix.notes && <p className="mt-0.5 break-words text-xs text-ink/65">{fix.notes}</p>}
              </div>
              <button
                type="button"
                onClick={() => onDelete(fix)}
                aria-label={`Delete ${meta.label.toLowerCase()}: ${fix.title}`}
                className="rounded-full p-1.5 text-red-600 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-ink"
              >
                <Trash2 size={16} aria-hidden />
              </button>
            </li>
          )
        })}
      </ul>

      <form onSubmit={submit} className="flex flex-col gap-3 rounded-2xl bg-lilac/15 p-4">
        <div role="group" aria-label="Entry type" className="flex flex-wrap gap-2">
          {KINDS.map((k) => {
            const on = kind === k
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                onClick={() => selectKind(k)}
                className={`font-display rounded-full px-3.5 py-1.5 text-sm font-semibold transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                  on ? 'bg-candy shadow-[0_3px_0_rgb(59_47_92/0.15)]' : 'bg-white/85 hover:bg-lilac/30'
                }`}
              >
                {KIND_META[k].label}
              </button>
            )
          })}
        </div>

        {kind === 'fix' && (
          items.length > 0 ? (
            <div className="flex flex-col gap-1">
              <label htmlFor="fix-item" className="text-xs font-semibold text-ink/75">Element to fix</label>
              <select
                id="fix-item"
                value={itemId}
                onChange={(e) => { setItemId(e.target.value); setError(null) }}
                className={fieldCls}
              >
                <option value="">Select an existing element…</option>
                {items.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </div>
          ) : (
            <p className="text-xs text-ink/70">Add an element to this cosplay first so you can link a fix to it.</p>
          )
        )}

        {kind === 'upgrade' && (
          <div className="flex flex-col gap-1">
            <label htmlFor="upgrade-item" className="text-xs font-semibold text-ink/75">Linked element (optional)</label>
            <select
              id="upgrade-item"
              value={itemId}
              onChange={(e) => setItemId(e.target.value)}
              className={fieldCls}
            >
              <option value="">New idea (no specific element)</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <input
            aria-label={`${KIND_META[kind].label} description`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={KIND_META[kind].placeholder}
            maxLength={200}
            className={`${fieldCls} min-w-0 flex-1 basis-56`}
          />
          <input
            aria-label="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (optional)"
            maxLength={300}
            className={`${fieldCls} min-w-0 flex-1 basis-44`}
          />
          <Button type="submit" disabled={busy || !title.trim() || (kind === 'fix' && items.length === 0)}>
            Add ➕
          </Button>
        </div>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      </form>
    </section>
  )
}
