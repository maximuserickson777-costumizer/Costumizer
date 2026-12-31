'use client'
/* eslint-disable @next/next/no-img-element */

import { useEffect, useId, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { ImagePlus, Recycle, Search, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { applyPriceResult, type PriceResponse } from '@/lib/data/detail-helpers'
import type { ItemInput } from '@/lib/data/items'
import { MAX_REF_PHOTOS } from '@/lib/data/photo-helpers'
import { formatMinutes, formatMoney } from '@/lib/domain/progress'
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
  loggedMinutes?: number
  /** Whether the cosplay is started (in progress / completed) so reused wardrobe items can be marked done. */
  canComplete?: boolean
  /** Items explicitly saved to Wardrobe Stash available to reuse when adding. */
  wardrobeItems?: WardrobeItem[]
  getPhotoUrl?: (photo: { storage_path: string }) => string
  onSubmit: (values: ItemFormValues, files?: File[]) => Promise<void> | void
  onCancel?: () => void
}

export function AddItemForm({
  currency,
  initial,
  loggedMinutes = 0,
  canComplete = true,
  wardrobeItems = [],
  getPhotoUrl,
  onSubmit,
  onCancel,
}: AddItemFormProps) {
  const photoInputId = useId()
  const [sourceTab, setSourceTab] = useState<'new' | 'existing'>('new')
  const [wardrobeQuery, setWardrobeQuery] = useState('')
  const [wardrobeCat, setWardrobeCat] = useState<ItemCategory | 'all'>('all')
  const [keepOriginalPrice, setKeepOriginalPrice] = useState(false)
  const [reusingId, setReusingId] = useState<string | null>(null)

  const [mode, setMode] = useState<ItemMode>(initial?.mode ?? 'buy')
  const [name, setName] = useState(initial?.name ?? '')
  const [category, setCategory] = useState<ItemCategory>(initial?.category ?? 'clothing')
  const [estimatedPrice, setEstimatedPrice] = useState(initial?.estimated_price != null ? String(initial.estimated_price) : '')
  const [price, setPrice] = useState(initial?.price != null ? String(initial.price) : '')
  const [quantity, setQuantity] = useState(String(initial?.quantity ?? 1))
  const [store, setStore] = useState(initial?.store ?? '')
  const [url, setUrl] = useState(initial?.url ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [inWardrobe, setInWardrobe] = useState<boolean>(Boolean(initial?.in_wardrobe))
  const [files, setFiles] = useState<File[]>([])
  const [fetching, setFetching] = useState(false)
  const [priceNote, setPriceNote] = useState<{ text: string; ok: boolean } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const filePreviews = useMemo(() => files.map((f) => ({ file: f, url: URL.createObjectURL(f) })), [files])
  useEffect(() => {
    return () => { filePreviews.forEach((p) => URL.revokeObjectURL(p.url)) }
  }, [filePreviews])

  const filteredWardrobe = useMemo(() => {
    const q = wardrobeQuery.trim().toLowerCase()
    return wardrobeItems.filter((w) => {
      if (w.category === 'materials') return false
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

  function handlePickFiles(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (picked.length === 0) return
    setFiles((prev) => [...prev, ...picked].slice(0, MAX_REF_PHOTOS))
  }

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
        in_wardrobe: false,
        status: canComplete ? 'done' : 'todo',
        url: w.mode === 'buy' ? w.url : null,
        store: w.mode === 'buy' ? w.store : null,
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
    try {
      priceNum = parseOptionalMoney(price, 'Actual price')
      estNum = mode === 'buy' ? parseOptionalMoney(estimatedPrice, 'Budget') : null
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check the price fields 💰')
      return
    }
    setError(null)
    setSaving(true)
    try {
      await onSubmit(
        {
          name: name.trim(),
          mode,
          category,
          quantity: qty,
          price: priceNum,
          estimated_price: estNum,
          url: mode === 'buy' ? (url.trim() || null) : null,
          store: mode === 'buy' ? (store.trim() || null) : null,
          image_url: initial?.image_url ?? null,
          notes: notes.trim() || null,
          in_wardrobe: category === 'materials' ? false : inWardrobe,
        },
        files,
      )
      if (!initial) {
        setName(''); setPrice(''); setEstimatedPrice(''); setUrl(''); setStore(''); setNotes('')
        setQuantity('1'); setFiles([]); setPriceNote(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save that 😿")
    } finally {
      setSaving(false)
    }
  }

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
            Items you&apos;ve explicitly saved to your <strong>Wardrobe Stash</strong> appear here so you can reuse them across builds.
          </p>
          {wardrobeItems.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-ink/15 bg-white/60 p-5 text-center text-sm text-ink/70">
              Your wardrobe stash is empty. Click <strong>+ Wardrobe</strong> on any finished element (except materials) to save it for future cosplays! ♻️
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
                    placeholder="Search saved boots, wigs, props…"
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
                  {ITEM_CATEGORIES.filter((c) => c.value !== 'materials').map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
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
                      <li key={w.id} className="flex items-center gap-2.5 rounded-2xl border-2 border-ink/10 bg-white p-2.5">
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <ModeToggle mode={mode} onChange={setMode} />
              <span className="text-sm text-ink/70">{mode === 'buy' ? 'Buying it from a shop' : 'Making it yourself'}</span>
            </div>
            {initial && mode === 'make' && (
              <span className="rounded-full bg-lilac/25 px-3 py-1 text-xs font-bold">
                ⏱️ Time crafted: {formatMinutes(loggedMinutes)}
              </span>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Element name" value={name} onChange={(e) => setName(e.target.value)} placeholder={mode === 'buy' ? 'Pink twin-tail wig' : 'EVA foam chestplate'} />
            <div className="flex flex-col gap-1">
              <label htmlFor="item-category" className="text-sm font-semibold">Category</label>
              <select
                id="item-category" value={category} onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className="rounded-2xl border-2 border-ink/15 bg-white px-4 py-2.5 outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
              >
                {ITEM_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
          </div>

          {mode === 'buy' ? (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <Input label={`Budget (optional, ${currency})`} type="number" inputMode="decimal" min="0" step="0.01" value={estimatedPrice} onChange={(e) => setEstimatedPrice(e.target.value)} placeholder="Planned cost" />
                <Input label={`Actual price (${currency})`} type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Paid / listed" />
                <Input label="Quantity" type="number" inputMode="numeric" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
              </div>
              <Input label="Store / shop (optional)" value={store} onChange={(e) => setStore(e.target.value)} placeholder="Arda Wigs, Etsy, Amazon…" />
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
            </>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label={`Materials / actual price (optional, ${currency})`} type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Optional cost" />
              <Input label="Quantity" type="number" inputMode="numeric" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
          )}

          <div className="flex flex-col gap-1">
            <label htmlFor="item-notes" className="text-sm font-semibold">Notes (optional)</label>
            <textarea
              id="item-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)}
              placeholder={mode === 'buy' ? 'Sizing notes, color swatch, delivery info…' : 'Foam thickness, paint colors, pattern notes…'}
              className="rounded-2xl border-2 border-ink/15 bg-white px-3 py-2 text-sm outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
            />
          </div>

          {!initial && (
            <div className="flex flex-col gap-2 rounded-2xl border border-ink/10 bg-white/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold">Reference photos ({files.length}/{MAX_REF_PHOTOS})</span>
                <label
                  htmlFor={photoInputId}
                  className={`font-display inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    files.length >= MAX_REF_PHOTOS
                      ? 'pointer-events-none bg-ink/10 text-ink/45'
                      : 'bg-candy/35 hover:bg-candy/60'
                  }`}
                >
                  <ImagePlus size={14} aria-hidden /> Add photo
                </label>
                <input
                  id={photoInputId}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  disabled={files.length >= MAX_REF_PHOTOS}
                  onChange={handlePickFiles}
                  className="sr-only"
                />
              </div>
              {filePreviews.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {filePreviews.map((p, idx) => (
                    <li key={p.url} className="relative h-14 w-14 overflow-hidden rounded-xl border border-ink/15">
                      <img src={p.url} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove photo"
                        className="absolute right-0.5 top-0.5 rounded-full bg-white/90 p-0.5 text-red-600 shadow"
                      >
                        <X size={11} aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {initial && initial.status === 'done' && category !== 'materials' && (
            <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-2xl bg-mint/25 px-3 py-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={inWardrobe}
                onChange={(e) => setInWardrobe(e.target.checked)}
                className="h-4 w-4 rounded accent-mint"
              />
              ♻️ Keep in my reusable Wardrobe Stash
            </label>
          )}

          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <div className="flex items-center justify-end gap-3">
            {onCancel && <Button variant="ghost" onClick={onCancel} disabled={saving}>Cancel</Button>}
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : initial ? 'Save' : 'Add'}</Button>
          </div>
        </form>
      )}
    </div>
  )
}
