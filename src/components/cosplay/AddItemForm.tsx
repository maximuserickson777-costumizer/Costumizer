'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { applyPriceResult, type PriceResponse } from '@/lib/data/detail-helpers'
import type { ItemInput } from '@/lib/data/items'
import { safeHref } from '@/lib/safe-href'
import { ITEM_CATEGORIES, type Item, type ItemCategory, type ItemMode } from '@/lib/domain/types'
import { ModeToggle } from './ModeToggle'

export type ItemFormValues = Omit<ItemInput, 'cosplay_id'>

export type AddItemFormProps = {
  currency: string
  /** Edit mode when provided. */
  initial?: Item
  onSubmit: (values: ItemFormValues) => Promise<void> | void
  onCancel?: () => void
}

export function AddItemForm({ currency, initial, onSubmit, onCancel }: AddItemFormProps) {
  const [mode, setMode] = useState<ItemMode>(initial?.mode ?? 'buy')
  const [name, setName] = useState(initial?.name ?? '')
  const [category, setCategory] = useState<ItemCategory>(initial?.category ?? 'clothing')
  const [quantity, setQuantity] = useState(String(initial?.quantity ?? 1))
  const [price, setPrice] = useState(initial?.price != null ? String(initial.price) : '')
  const [url, setUrl] = useState(initial?.url ?? '')
  const [store, setStore] = useState(initial?.store ?? '')
  const [imageUrl, setImageUrl] = useState(initial?.image_url ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [fetching, setFetching] = useState(false)
  const [priceNote, setPriceNote] = useState<{ text: string; ok: boolean } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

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
    const { patch, message, ok } = applyPriceResult(result, { name, price, store, image_url: imageUrl }, currency)
    if (patch.name !== undefined) setName(patch.name)
    if (patch.price !== undefined) setPrice(patch.price)
    if (patch.store !== undefined) setStore(patch.store)
    if (patch.image_url !== undefined) setImageUrl(patch.image_url)
    setPriceNote({ text: message ?? 'Found it! Price filled in ✨', ok: ok && !message })
    setFetching(false)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) { setError('Give this item a name ✨'); return }
    const qty = Math.floor(Number(quantity))
    if (!Number.isFinite(qty) || qty < 1) { setError('Quantity should be at least 1'); return }
    const priceNum = price.trim() === '' ? null : Number(price)
    if (priceNum !== null && (!Number.isFinite(priceNum) || priceNum < 0)) { setError('Price should be a positive number 💰'); return }
    setError(null)
    setSaving(true)
    try {
      await onSubmit({
        name: name.trim(), mode, category, quantity: qty, price: priceNum,
        url: url.trim() || null, store: store.trim() || null, image_url: imageUrl.trim() || null, notes: notes.trim() || null,
      })
      if (!initial) {
        setName(''); setPrice(''); setUrl(''); setStore(''); setImageUrl(''); setNotes(''); setQuantity('1'); setPriceNote(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save that 😿")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-wrap items-center gap-3">
        <ModeToggle mode={mode} onChange={setMode} />
        <span className="text-sm text-ink/70">{mode === 'buy' ? 'Buying it from a shop' : 'Making it yourself'}</span>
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
      <Input label="Item name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Pink twin-tail wig" />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="item-category" className="text-sm font-semibold">Category</label>
          <select
            id="item-category" value={category} onChange={(e) => setCategory(e.target.value as ItemCategory)}
            className="rounded-2xl border-2 border-ink/15 bg-white px-4 py-2.5 outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
          >
            {ITEM_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.emoji} {c.label}</option>)}
          </select>
        </div>
        <Input label={`Price (${currency})`} type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
        <Input label="Quantity" type="number" inputMode="numeric" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
      </div>
      {initial && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Store" value={store} onChange={(e) => setStore(e.target.value)} />
          <Input label="Image URL" type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-3">
        <Button type="submit" disabled={saving}>{saving ? 'Saving…' : initial ? 'Save item 💾' : 'Add item ➕'}</Button>
        {onCancel && <Button variant="ghost" onClick={onCancel} disabled={saving}>Cancel</Button>}
      </div>
    </form>
  )
}
