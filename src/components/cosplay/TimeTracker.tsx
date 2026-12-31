'use client'

import Link from 'next/link'
import { Trash2 } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { useToday } from '@/components/ui/useToday'
import { elapsedMinutes, formatClock, manualMinutes, parseTimer, TIMER_KEY } from '@/lib/data/detail-helpers'
import { formatMinutes, todayLocal } from '@/lib/domain/progress'
import type { Item, TimeLog } from '@/lib/domain/types'

export type TimeTrackerProps = {
  cosplayId: string
  items: Pick<Item, 'id' | 'name'>[]
  logs: TimeLog[]
  onAdd: (input: { minutes: number; note: string | null; logged_on: string; item_id: string | null }) => Promise<void>
  onDelete: (log: TimeLog) => void
}

export const TIMER_EVENT = 'costumizer:timer'
export const subscribeTimer = (cb: () => void) => {
  window.addEventListener('storage', cb)
  window.addEventListener(TIMER_EVENT, cb)
  return () => { window.removeEventListener('storage', cb); window.removeEventListener(TIMER_EVENT, cb) }
}
export const getTimerSnapshot = () => { try { return localStorage.getItem(TIMER_KEY) } catch { return null } }
export const getTimerServerSnapshot = () => null

export function writeTimer(value: string | null) {
  try {
    if (value === null) localStorage.removeItem(TIMER_KEY); else localStorage.setItem(TIMER_KEY, value)
  } catch { /* storage unavailable */ }
  window.dispatchEvent(new Event(TIMER_EVENT))
}

export function TimeTracker({ cosplayId, items, logs, onAdd, onDelete }: TimeTrackerProps) {
  const { toast } = useToast()
  const timer = parseTimer(useSyncExternalStore(subscribeTimer, getTimerSnapshot, getTimerServerSnapshot))
  const mine = timer?.cosplayId === cosplayId ? timer : null
  const other = timer && !mine ? timer : null

  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!mine) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [mine])

  const [timerItemId, setTimerItemId] = useState('')
  const [manualItemId, setManualItemId] = useState('')
  const [hours, setHours] = useState('')
  const [mins, setMins] = useState('')
  const [note, setNote] = useState('')
  const today = useToday()
  const [day, setDay] = useState<string | null>(null) // null = today
  const loggedOn = day ?? today ?? ''
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const itemNameById = new Map(items.map((i) => [i.id, i.name]))
  const activeTimerItemId = mine ? (mine.itemId ?? '') : timerItemId

  function changeTimerItem(nextItemId: string) {
    setTimerItemId(nextItemId)
    if (mine) {
      writeTimer(JSON.stringify({ cosplayId, startedAt: mine.startedAt, itemId: nextItemId || null }))
    }
  }

  function start() {
    writeTimer(JSON.stringify({ cosplayId, startedAt: Date.now(), itemId: timerItemId || null }))
    setNow(Date.now())
  }

  async function stop() {
    if (!mine || busy) return
    setBusy(true)
    try {
      const minutes = elapsedMinutes(mine.startedAt, Date.now())
      const validItemId = mine.itemId && itemNameById.has(mine.itemId) ? mine.itemId : null
      await onAdd({ minutes, note: null, logged_on: todayLocal(), item_id: validItemId })
      writeTimer(null)
    } catch {
      toast({ title: "Couldn't save that time — your timer is still running", emoji: '😿' })
    } finally {
      setBusy(false)
    }
  }

  async function logManual(e: FormEvent) {
    e.preventDefault()
    const total = manualMinutes(hours, mins)
    if (total === null) { setError('Enter some time — hours and/or minutes ⏱️'); return }
    const on = loggedOn || todayLocal()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(on)) { setError('Pick a valid date 📅'); return }
    if (on > todayLocal()) { setError("You can't log time in the future 🔮"); return }
    setError(null)
    setBusy(true)
    try {
      const validItemId = manualItemId && itemNameById.has(manualItemId) ? manualItemId : null
      await onAdd({ minutes: total, note: note.trim() || null, logged_on: on, item_id: validItemId })
      setHours(''); setMins(''); setNote(''); setDay(null); setManualItemId('')
    } catch {
      setError("Couldn't log that 😿")
    } finally {
      setBusy(false)
    }
  }

  const recent = logs.slice(0, 8)
  const field = 'rounded-2xl border-2 border-ink/15 bg-white px-3 py-2 text-sm outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30'

  return (
    <section aria-labelledby="time-heading" className="sticker !transform-none p-5">
      <h2 id="time-heading" className="font-display mb-3 text-2xl">Crafting time ⏱️</h2>
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-sky/20 p-3">
        {mine ? (
          <>
            <span className="font-display text-3xl tabular-nums" aria-live="off">{formatClock(now - mine.startedAt)}</span>
            <Button onClick={stop} disabled={busy}>Stop &amp; log ⏹️</Button>
            <button type="button" onClick={() => writeTimer(null)} className="text-sm underline">Discard</button>
          </>
        ) : (
          <>
            <Button onClick={start} disabled={!!other}>Start timer ▶️</Button>
            {other && (
              <p role="status" className="text-sm">
                A timer is already running for another cosplay. <Link href={`/cosplays/${other.cosplayId}`} className="font-semibold underline">Go to it</Link>{' '}
                or <button type="button" onClick={() => writeTimer(null)} className="font-semibold underline">discard it</button>.
              </p>
            )}
          </>
        )}
        {items.length > 0 && !other && (
          <select
            aria-label="Element for timer (optional)"
            value={activeTimerItemId}
            onChange={(e) => changeTimerItem(e.target.value)}
            className={`${field} ml-auto max-w-full sm:max-w-52`}
          >
            <option value="">Whole cosplay (general)</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        )}
      </div>
      <form onSubmit={logManual} className="mb-4 flex flex-wrap items-end gap-2">
        <label className="flex flex-col text-sm font-semibold">Hours
          <input type="number" min="0" step="1" inputMode="numeric" value={hours} onChange={(e) => setHours(e.target.value)} className={`${field} w-20`} />
        </label>
        <label className="flex flex-col text-sm font-semibold">Minutes
          <input type="number" min="0" step="1" inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value)} className={`${field} w-20`} />
        </label>
        <label className="flex flex-col text-sm font-semibold">Date
          <input type="date" value={loggedOn} max={today ?? undefined} onChange={(e) => setDay(e.target.value)} className={field} />
        </label>
        {items.length > 0 && (
          <label className="flex min-w-0 flex-1 basis-40 flex-col text-sm font-semibold">Element (optional)
            <select value={manualItemId} onChange={(e) => setManualItemId(e.target.value)} className={field}>
              <option value="">Whole cosplay</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </label>
        )}
        <label className="flex min-w-0 flex-1 basis-40 flex-col text-sm font-semibold">Note
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Sanded the helmet" className={field} />
        </label>
        <Button type="submit" variant="secondary" disabled={busy}>Log time</Button>
      </form>
      {error && <p role="alert" className="mb-2 text-sm text-red-600">{error}</p>}
      {recent.length === 0 ? (
        <p className="rounded-2xl bg-lilac/15 p-3 text-center text-sm text-ink/70">No time logged yet — start the timer when you pick up your tools 🧵</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {recent.map((l) => {
            const linkedName = l.item_id ? itemNameById.get(l.item_id) : null
            return (
              <li key={l.id} className="flex items-center gap-3 rounded-2xl px-2 py-1.5 hover:bg-lilac/10">
                <span className="font-display w-16 shrink-0 font-semibold">{formatMinutes(l.minutes)}</span>
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                  {linkedName && (
                    <span className="rounded-full bg-lilac/25 px-2 py-0.5 text-xs font-semibold text-ink/80">
                      ↳ {linkedName}
                    </span>
                  )}
                  <span className="min-w-0 truncate text-sm text-ink/80">{l.note || (linkedName ? '' : '—')}</span>
                </div>
                <span className="shrink-0 text-xs text-ink/60">{l.logged_on}</span>
                <button type="button" onClick={() => onDelete(l)} aria-label={`Delete ${formatMinutes(l.minutes)} log from ${l.logged_on}`} className="rounded-full p-1.5 text-red-600 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-ink">
                  <Trash2 size={16} aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
