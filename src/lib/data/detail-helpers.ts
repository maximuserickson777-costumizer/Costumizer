import type { PriceResult } from '@/lib/price/extract'
import type { Cosplay, ItemStatus } from '@/lib/domain/types'
import { todayLocal } from '@/lib/domain/progress'

/** Patch fragment for an item status change: `done_at` is set only while done. */
export function itemStatusPatch(status: ItemStatus, now: Date = new Date()): { status: ItemStatus; done_at: string | null } {
  return { status, done_at: status === 'done' ? now.toISOString() : null }
}

export function taskDonePatch(isDone: boolean, now: Date = new Date()): { is_done: boolean; done_at: string | null } {
  return { is_done: isDone, done_at: isDone ? now.toISOString() : null }
}

// ---------- Lifecycle ----------
type LifecyclePatch = Partial<Pick<Cosplay, 'status' | 'started_at' | 'finished_at'>>

/** `on` is the user-chosen start date (YYYY-MM-DD) or a Date (local day used). */
export function startPatch(on: string | Date = new Date()): LifecyclePatch {
  return { status: 'in_progress', started_at: typeof on === 'string' ? on : todayLocal(on) }
}

/** `on` is the user-chosen finish date; a missing or later start date is adjusted to match. */
export function completePatch(c: Pick<Cosplay, 'started_at'>, on: string | Date = new Date()): LifecyclePatch {
  const day = typeof on === 'string' ? on : todayLocal(on)
  const started_at = !c.started_at || day < c.started_at ? day : c.started_at
  return { status: 'completed', finished_at: day, started_at }
}

export function reopenPatch(): LifecyclePatch {
  return { status: 'in_progress', finished_at: null }
}

// ---------- Items & steps ----------
/** Status for the item checkmark: checked → done, unchecked → todo. */
export const checkedStatus = (checked: boolean): ItemStatus => (checked ? 'done' : 'todo')

/** Position for a new row appended to a category (or list): one past the current maximum. */
export function nextPosition(rows: { position: number }[]): number {
  return rows.reduce((max, r) => Math.max(max, r.position + 1), 0)
}

/** "Steps (2/5)", or just "Steps" when there are none. */
export function stepsLabel(steps: { is_done: boolean }[]): string {
  if (steps.length === 0) return 'Steps'
  return `Steps (${steps.filter((s) => s.is_done).length}/${steps.length})`
}

/** Insert a new log keeping the server order: logged_on desc, newest first within a day. */
export function insertLog<T extends { logged_on: string }>(logs: T[], log: T): T[] {
  const idx = logs.findIndex((l) => l.logged_on <= log.logged_on)
  return idx === -1 ? [...logs, log] : [...logs.slice(0, idx), log, ...logs.slice(idx)]
}

// ---------- Timer ----------
export const TIMER_KEY = 'cosplanner.timer'
export type TimerState = { cosplayId: string; startedAt: number; itemId?: string | null }

export function parseTimer(raw: string | null): TimerState | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as Partial<TimerState> | null
    if (!v || typeof v.cosplayId !== 'string' || !v.cosplayId) return null
    if (typeof v.startedAt !== 'number' || !Number.isFinite(v.startedAt) || v.startedAt <= 0) return null
    const itemId = typeof v.itemId === 'string' && v.itemId ? v.itemId : null
    return itemId ? { cosplayId: v.cosplayId, startedAt: v.startedAt, itemId } : { cosplayId: v.cosplayId, startedAt: v.startedAt }
  } catch {
    return null
  }
}

/** Whole minutes, rounded up, at least 1. */
export function elapsedMinutes(startedAt: number, now: number): number {
  const ms = Math.max(0, now - startedAt)
  return Math.max(1, Math.ceil(ms / 60_000))
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const p = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`
}

/** Hours + minutes text fields → total minutes, or null when invalid / zero. */
export function manualMinutes(hours: string, minutes: string): number | null {
  const h = hours.trim() === '' ? 0 : Number(hours)
  const m = minutes.trim() === '' ? 0 : Number(minutes)
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || m < 0) return null
  const total = Math.round(h * 60 + m)
  return total > 0 && total <= 24 * 60 * 31 ? total : null
}

// ---------- Price fetch ----------
export type PriceReason = Extract<PriceResult, { ok: false }>['reason'] | 'unauthorized'
export type PriceResponse = PriceResult | { ok: false; reason: 'unauthorized'; title?: string | null; image?: string | null; store?: string }

export type PriceFormFields = { name: string; price: string; store: string; image_url: string }

export function priceFailureMessage(reason: PriceReason, store?: string): string {
  switch (reason) {
    case 'blocked': return `${store || 'That shop'} didn't let us peek 🙈 — type the price in`
    case 'no_price': return "We found the page but couldn't spot a price 🤔 — type it in"
    case 'timeout': return 'That page took too long to answer 🐢 — type the price in'
    case 'invalid_url': return "That doesn't look like a link 🔗 — check it and try again"
    case 'unauthorized': return 'Please sign in again to fetch prices 🔑'
    default: return "We couldn't load that page 😿 — type the price in"
  }
}

/** Turns a price-API answer into a form patch plus an optional message. Never overwrites typed-in values. */
export function applyPriceResult(
  result: PriceResponse,
  form: PriceFormFields,
  profileCurrency: string,
): { patch: Partial<PriceFormFields>; message: string | null; ok: boolean } {
  const patch: Partial<PriceFormFields> = {}
  if (!form.name.trim() && result.title) patch.name = result.title
  if (!form.store.trim() && result.store) patch.store = result.store
  if (!form.image_url.trim() && result.image) patch.image_url = result.image

  if (!result.ok) return { patch, message: priceFailureMessage(result.reason, result.store), ok: false }

  const cur = result.currency?.trim().toUpperCase() || null
  if (cur && cur !== profileCurrency.toUpperCase()) {
    return {
      patch,
      message: `This shop listed ${cur} ${result.price.toFixed(2)} — enter the price in ${profileCurrency.toUpperCase()}`,
      ok: true,
    }
  }
  patch.price = String(result.price)
  return { patch, message: null, ok: true }
}
