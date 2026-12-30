'use client'
/* eslint-disable @next/next/no-img-element */

import { useMemo, useState, type FormEvent } from 'react'
import { Recycle, Search, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { applyPriceResult, type PriceResponse } from '@/lib/data/detail-helpers'
import type { ItemInput } from '@/lib/data/items'
import { formatMoney } from '@/lib/domain/progress'
import { safeHref } from '@/lib/safe-href'
import {
  ITEM_CATEGORIES,
  type Item,
  type ItemCategory,
  type ItemMode,
  type WardrobeItem,
} from '@/lib/domain/types'
import { ModeToggle } from './ModeToggle'

export type ItemFormValues = Omit<ItemInput, 'cosplay_id'>

export type AddItemFormProps = {
  currency: string
  /** Edit mode when provided. */
  initial?: Item
  /** Completed items from any cosplay available to reuse when adding. */
  wardrobeItems?: WardrobeItem[]
  getPhotoUrl?: (photo: { storage_path: string }) => string
  onSubmit: (values: ItemFormValues) => Promise<void> | void
  onCancel?: () => void
}

export function AddItemForm({
  currency,
  initial,
  wardrobeItems = [],
  getPhotoUrl,
  onSubmit,
  onCancel,
}: AddItemFormProps) {
  const [sourceTab, setSourceTab] = useState<'new' | 'existing'>('new')
  const [wardrobeQuery, setWardrobeQuery] = useState('')
  const [wardrobeCat, setWardrobeCat] = useState<ItemCategory | 'all'>('all')
  const [keepOriginalPrice, setKeepOriginalPrice] = useState(false)
  const [reusingId, setReusingId] = useState<string | null>(null)

  const [mode, setMode] = useState<ItemMode>(initial?.mode ?? 'buy')
  const [name, setName] = useState(initial?.name ?? '')
  const [category, setCategory] = useState<ItemCategory>(initial?.category ?? 'clothing')
  const [quantity, setQuantity] = useState(String(initial?.quantity ?? 1))
  const [price, setPrice] = useState(initial?.price != null ? String(initial.price) : '')
  const [estimatedPrice, setEstimatedPrice] = useState(initial?.estimated_price != null ? String(initial.estimated_price) : '')
  const [shippingCost, setShippingCost] = useState(initial?.shipping_cost != null ? String(initial.shipping_cost) : '')
  const [expiresOn, setExpiresOn] = useState(initial?.expires_on ?? '')
  const [url, setUrl] = useState(initial?.url ?? '')
  const [store, setStore] = useState(initial?.store ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [fetching, setFetching] = useState(false)
  const [priceNote, setPriceNote] = useState<{ text: string; ok: boolean } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Deduplicate wardrobe items by original source (if an item was already reused, show the original)
  const filteredWardrobe = useMemo(() => {
    const q = wardrobeQuery.trim().toLowerCase()
    return wardrobeItems.filter((w) => {
      if (wardrobeCat !== 'all' && w.category !== wardrobeCat) return false
      if (!q) return true
      return (
        w.name.toLowerCase().includes(q) ||
        w.source_cosplay_name.toLowerCase().includes(q) ||
        (w.store?.toLowerCase().includes(q) ?? false) ||
        (w.notes?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [wardrobeItems, wardrobeQuery, wardrobeCat])

  async function reuseItem(w: WardrobeItem) {
    setReusingId(w.id)
    setError(null)
    try {
      await onSubmit({
        name: w.name,
        mode: w.mode,
        category: w.category,
        quantity: w.quantity,
        price: keepOriginalPrice ? w.price : 0,
        estimated_price: null,
        shipping_cost: null,
        reused_from_item_id: w.reused_from_item_id ?? w.id,
        expires_on: w.expires_on ?? null,
        status: 'done',
        url: w.url,
        store: w.store,
        image_url: w.source_photo_path && getPhotoUrl ? getPhotoUrl({ storage_path: w.source_photo_path }) : w.image_url,
        notes: w.notes ? `${w.notes} (Reused from ${w.source_cosplay_name})` : `Reused from ${w.source_cosplay_name}`,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't add that wardrobe item 😿")
    } finally {
      setReusingId(null)
    }
  }

  async function fetchPrice() {
    const href = safeHref(url)
    if (!href) { setPriceNote({ text: url.trim() ? "That doesn't look like a link 🔗" : 'Paste a link first 🔗', ok: false }); return }
    setFetching(true)
    setPriceNote(null)
    let result: PriceResponse
    try {
      const res = await fetch('/api/price', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: href }),
      })
      result = (await res.json()) as PriceResponse
    } catch {
      result = { ok: false, reason: 'fetch_failed' }
    }
    const { patch, message, ok } = applyPriceResult(result, { name, price, store, image_url: '' }, currency)
    if (patch.name !== undefined) setName(patch.name)
    if (patch.price !== undefined) setPrice(patch.price)
    if (patch.store !== undefined) setStore(patch.store)
    setPriceNote({ text: message ?? 'Found it! Price filled in ✨', ok: ok && !message })
    setFetching(false)
  }

  function parseOptionalMoney(raw: string, label: string): number | null {
    if (raw.trim() === '') return null
    const n = Number(raw)
    if (!Number.isFinite(n) || n < 0) throw new Error(`${label} should be a positive number 💰`)
    return n
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) { setError('Give this element a name ✨'); return }
    const qty = Math.floor(Number(quantity))
    if (!Number.isFinite(qty) || qty < 1) { setError('Quantity should be at least 1'); return }
    let priceNum: number | null
    let estNum: number | null
    let shipNum: number | null
    try {
      priceNum = parseOptionalMoney(price, 'Actual price')
      estNum = parseOptionalMoney(estimatedPrice, 'Estimated price')
      shipNum = parseOptionalMoney(shippingCost, 'Shipping cost')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check the price fields 💰')
      return
    }
    setError(null)
    setSaving(true)
    try {
      await onSubmit({
        name: name.trim(),
        mode,
        category,
        quantity: qty,
        price: priceNum,
        estimated_price: estNum,
        shipping_cost: shipNum,
        expires_on: expiresOn || null,
        url: url.trim() || null,
        store: store.trim() || null,
        image_url: initial?.image_url ?? null,
        notes: notes.trim() || null,
      })
      if (!initial) {
        setName(''); setPrice(''); setEstimatedPrice(''); setShippingCost('')
        setExpiresOn(''); setUrl(''); setStore(''); setNotes(''); setQuantity('1'); setPriceNote(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save that 😿")
    } finally {
      setSaving(false)
    }
  }

  const hasExtraValues = Boolean(initial && (initial.store || initial.estimated_price != null || initial.shipping_cost != null || initial.expires_on || initial.notes))

  return (
    <div className="flex flex-col gap-4">
      {!initial && (
        <div className="inline-flex w-fit overflow-hidden rounded-full border-2 border-ink/15 bg-white" role="tablist" aria-label="Add element mode">
          <button
            type="button"
            role="tab"
            aria-selected={sourceTab === 'new'}
            onClick={() => setSourceTab('new')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-sm font-semibold transition ${
              sourceTab === 'new' ? 'bg-candy text-ink' : 'hover:bg-lilac/20'
            }`}
          >
            <Sparkles size={15} aria-hidden /> New element
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sourceTab === 'existing'}
            onClick={() => setSourceTab('existing')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-sm font-semibold transition ${
              sourceTab === 'existing' ? 'bg-mint text-ink' : 'hover:bg-lilac/20'
            }`}
          >
            <Recycle size={15} aria-hidden /> From wardrobe ({wardrobeItems.length})
          </button>
        </div>
      )}

      {!initial && sourceTab === 'existing' ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink/75">
            Any element you mark <strong>done</strong> in any cosplay becomes reusable here — pick one to add it to this build as already completed!
          </p>
          {wardrobeItems.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-ink/15 bg-white/60 p-5 text-center text-sm text-ink/70">
              No completed wardrobe items yet. Check off an element in any cosplay and it will show up here for future builds! ♻️
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/50" />
                  <input
                    type="search"
                    value={wardrobeQuery}
                    onChange={(e) => setWardrobeQuery(e.target.value)}
                    placeholder="Search completed boots, wigs, props…"
                    aria-label="Search wardrobe items"
                    className="w-full rounded-2xl border-2 border-ink/15 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
                  />
                </div>
                <select
                  aria-label="Filter wardrobe by category"
                  value={wardrobeCat}
                  onChange={(e) => setWardrobeCat(e.target.value as ItemCategory | 'all')}
                  className="rounded-2xl border-2 border-ink/15 bg-white px-3 py-2 text-sm outline-none focus:border-lilac"
                >
                  <option value="all">All categories</option>
                  {ITEM_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
              <label className="inline-flex w-fit cursor-pointer items-center gap-2 text-xs font-semibold text-ink/75">
                <input
                  type="checkbox"
                  checked={keepOriginalPrice}
                  onChange={(e) => setKeepOriginalPrice(e.target.checked)}
                  className="h-4 w-4 rounded accent-candy"
                />
                Count original item price toward this cosplay’s budget (unchecked = $0 already owned)
              </label>
              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
              {filteredWardrobe.length === 0 ? (
                <p className="py-3 text-center text-sm text-ink/60">No matching wardrobe items.</p>
              ) : (
                <ul className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                  {filteredWardrobe.map((w) => {
                    const thumb = w.source_photo_path && getPhotoUrl
                      ? getPhotoUrl({ storage_path: w.source_photo_path })
                      : w.image_url
                    return (
                      <li
                        key={w.id}
                        className="flex items-center gap-2.5 rounded-2xl border-2 border-ink/10 bg-white p-2.5"
                      >
                        {thumb && (
                          <img src={thumb} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" referrerPolicy="no-referrer" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-display text-sm font-semibold">{w.name}</p>
                          <p className="truncate text-xs text-ink/65">
                            from {w.source_cosplay_name} · {ITEM_CATEGORIES.find((c) => c.value === w.category)?.label ?? w.category}
                          </p>
                          <p className="truncate text-[11px] text-ink/55">
                            {w.price != null ? formatMoney(w.price, currency) : 'No price'}
                            {w.store ? ` · ${w.store}` : ''}
                            {w.expires_on ? ` · exp ${w.expires_on}` : ''}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={reusingId !== null}
                          onClick={() => void reuseItem(w)}
                        >
                          {reusingId === w.id ? 'Adding…' : '＋ Reuse'}
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-wrap items-center gap-3">
            <ModeToggle mode={mode} onChange={setMode} />
            <span className="text-sm text-ink/70">{mode === 'buy' ? 'Buying it from a shop' : 'Making it yourself'}</span>
          </div>
          <Input label="Element name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Pink twin-tail wig" />
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="item-category" className="text-sm font-semibold">Category</label>
              <select
                id="item-category" value={category} onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className="rounded-2xl border-2 border-ink/15 bg-white px-4 py-2.5 outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
              >
                {ITEM_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <Input label={`Actual price (${currency})`} type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Paid / listed" />
            <Input label="Quantity" type="number" inputMode="numeric" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="item-url" className="text-sm font-semibold">Link (optional)</label>
            <div className="flex gap-2">
              <input
                id="item-url" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…"
                className="min-w-0 flex-1 rounded-2xl border-2 border-ink/15 bg-white px-4 py-2.5 outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
              />
              <Button variant="secondary" onClick={fetchPrice} disabled={fetching}>{fetching ? 'Peeking…' : 'Fetch price ✨'}</Button>
            </div>
            {priceNote && (
              <p role="status" className={`text-sm ${priceNote.ok ? 'text-emerald-700' : 'text-ink/80'}`}>{priceNote.text}</p>
            )}
          </div>

          <details className="rounded-2xl border border-ink/10 bg-white/60 p-3" open={hasExtraValues}>
            <summary className="cursor-pointer text-sm font-semibold text-ink/80">
              More details (store, estimated cost, shipping, expiry, notes)
            </summary>
            <div className="mt-3 flex flex-col gap-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <Input label={`Estimated (${currency})`} type="number" inputMode="decimal" min="0" step="0.01" value={estimatedPrice} onChange={(e) => setEstimatedPrice(e.target.value)} placeholder="Planned budget" />
                <Input label={`Shipping / tax (${currency})`} type="number" inputMode="decimal" min="0" step="0.01" value={shippingCost} onChange={(e) => setShippingCost(e.target.value)} placeholder="0.00" />
                <Input label="Expires on (contacts, etc.)" type="date" value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} />
              </div>
              <Input label="Store / shop" value={store} onChange={(e) => setStore(e.target.value)} placeholder="Arda Wigs, Etsy, Joann…" />
              <div className="flex flex-col gap-1">
                <label htmlFor="item-notes" className="text-sm font-semibold">Notes</label>
                <textarea
                  id="item-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)}
                  placeholder="Color code, yarn weight, sizing notes…"
                  className="rounded-2xl border-2 border-ink/15 bg-white px-3 py-2 text-sm outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
                />
              </div>
            </div>
          </details>

          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-3">
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : initial ? 'Save element 💾' : 'Add element ➕'}</Button>
            {onCancel && <Button variant="ghost" onClick={onCancel} disabled={saving}>Cancel</Button>}
          </div>
        </form>
      )}
    </div>
  )
}
