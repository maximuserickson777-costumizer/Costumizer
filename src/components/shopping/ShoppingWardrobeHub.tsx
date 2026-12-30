'use client'
/* eslint-disable @next/next/no-img-element */

import Link from 'next/link'
import { useCallback, useMemo, useState } from 'react'
import { Check, ExternalLink, Recycle, Ruler, Search, ShoppingBag } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { celebrate } from '@/components/fun/celebrate'
import { updateItem } from '@/lib/data/items'
import { refPhotoUrl } from '@/lib/data/photos'
import { daysUntil, formatMoney, itemCost, itemEstimatedCost } from '@/lib/domain/progress'
import {
  ITEM_CATEGORIES,
  type ItemCategory,
  type Measurements,
  type ShoppingItem,
  type WardrobeItem,
} from '@/lib/domain/types'
import { safeHref } from '@/lib/safe-href'
import { createClient } from '@/lib/supabase/client'

export type ShoppingWardrobeHubProps = {
  initialShopping: ShoppingItem[]
  initialWardrobe: WardrobeItem[]
  currency: string
  measurements: Measurements | null
}

const MEASUREMENT_LABELS: [keyof Measurements, string][] = [
  ['height', 'Height'],
  ['chest', 'Chest / Bust'],
  ['waist', 'Waist'],
  ['hips', 'Hips'],
  ['shoulders', 'Shoulders'],
  ['inseam', 'Inseam'],
  ['shoe_size', 'Shoe Size'],
  ['head', 'Head Circ.'],
  ['wig_cap', 'Wig Cap'],
  ['contacts_bc', 'Contacts BC'],
  ['contacts_dia', 'Contacts DIA'],
  ['contacts_power', 'Contacts Power'],
]

export function ShoppingWardrobeHub({
  initialShopping,
  initialWardrobe,
  currency,
  measurements,
}: ShoppingWardrobeHubProps) {
  const sb = useMemo(() => createClient(), [])
  const { toast } = useToast()
  const [tab, setTab] = useState<'shopping' | 'wardrobe'>('shopping')
  const [shopping, setShopping] = useState(initialShopping)
  const [wardrobe, setWardrobe] = useState(initialWardrobe)
  const [groupBy, setGroupBy] = useState<'store' | 'cosplay'>('store')
  const [statusFilter, setStatusFilter] = useState<'all' | 'todo' | 'in_progress'>('all')
  const [query, setQuery] = useState('')
  const [catFilter, setCatFilter] = useState<ItemCategory | 'all'>('all')
  const [sizesOpen, setSizesOpen] = useState(false)

  const getPhotoUrl = useCallback((path: string) => refPhotoUrl(sb, path), [sb])

  const filteredShopping = useMemo(() => {
    const q = query.trim().toLowerCase()
    return shopping.filter((it) => {
      if (statusFilter !== 'all' && it.status !== statusFilter) return false
      if (catFilter !== 'all' && it.category !== catFilter) return false
      if (!q) return true
      return (
        it.name.toLowerCase().includes(q) ||
        it.cosplay_name.toLowerCase().includes(q) ||
        (it.store?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [shopping, statusFilter, catFilter, query])

  const groupedShopping = useMemo(() => {
    const map = new Map<string, ShoppingItem[]>()
    for (const item of filteredShopping) {
      const key = groupBy === 'store'
        ? (item.store?.trim() || 'Unspecified store')
        : item.cosplay_name
      const list = map.get(key) ?? []
      list.push(item)
      map.set(key, list)
    }
    return Array.from(map.entries()).sort(([a], [b]) => {
      if (a === 'Unspecified store') return 1
      if (b === 'Unspecified store') return -1
      return a.localeCompare(b)
    })
  }, [filteredShopping, groupBy])

  const totalRemaining = useMemo(
    () => filteredShopping.reduce((sum, it) => sum + itemEstimatedCost(it), 0),
    [filteredShopping],
  )

  const filteredWardrobe = useMemo(() => {
    const q = query.trim().toLowerCase()
    return wardrobe.filter((w) => {
      if (catFilter !== 'all' && w.category !== catFilter) return false
      if (!q) return true
      return (
        w.name.toLowerCase().includes(q) ||
        w.source_cosplay_name.toLowerCase().includes(q) ||
        (w.store?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [wardrobe, catFilter, query])

  async function markStatus(item: ShoppingItem, nextStatus: 'todo' | 'in_progress' | 'done') {
    const prevShopping = shopping
    if (nextStatus === 'done') {
      setShopping((prev) => prev.filter((x) => x.id !== item.id))
    } else {
      setShopping((prev) => prev.map((x) => (x.id === item.id ? { ...x, status: nextStatus } : x)))
    }
    try {
      const saved = await updateItem(sb, item.id, { status: nextStatus })
      if (nextStatus === 'done') {
        void celebrate('small')
        toast({ title: `${item.name} got! Added to your reusable wardrobe ♻️`, emoji: '🛍️' })
        setWardrobe((prev) => [
          { ...saved, source_cosplay_name: item.cosplay_name, source_cosplay_series: item.cosplay_series, source_photo_path: null },
          ...prev,
        ])
      } else {
        toast({ title: nextStatus === 'in_progress' ? 'Marked as ordered 📦' : 'Moved back to Need to buy', emoji: '✨' })
      }
    } catch {
      setShopping(prevShopping)
      toast({ title: "Couldn't update that item", emoji: '🙈' })
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">Shop &amp; Wardrobe 🛍️</h1>
          <p className="text-sm text-ink/70">
            Bundle orders across all active cosplays, or browse your completed wardrobe items to reuse in future builds.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setSizesOpen(true)}>
          <Ruler size={16} aria-hidden /> My Measurements
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex overflow-hidden rounded-full border-2 border-ink/15 bg-white" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'shopping'}
            onClick={() => setTab('shopping')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold transition ${
              tab === 'shopping' ? 'bg-candy text-ink' : 'hover:bg-lilac/20'
            }`}
          >
            <ShoppingBag size={16} aria-hidden /> To Buy ({shopping.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'wardrobe'}
            onClick={() => setTab('wardrobe')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold transition ${
              tab === 'wardrobe' ? 'bg-mint text-ink' : 'hover:bg-lilac/20'
            }`}
          >
            <Recycle size={16} aria-hidden /> Wardrobe Stash ({wardrobe.length})
          </button>
        </div>

        {tab === 'shopping' && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-butter/70 px-3 py-1 text-sm font-bold">
              Est. remaining: {formatMoney(totalRemaining, currency)}
            </span>
            <div className="inline-flex overflow-hidden rounded-full border-2 border-ink/15 bg-white text-xs font-semibold">
              <button
                type="button"
                aria-pressed={groupBy === 'store'}
                onClick={() => setGroupBy('store')}
                className={`px-3 py-1.5 ${groupBy === 'store' ? 'bg-lilac/50' : 'hover:bg-lilac/20'}`}
              >
                By Store
              </button>
              <button
                type="button"
                aria-pressed={groupBy === 'cosplay'}
                onClick={() => setGroupBy('cosplay')}
                className={`px-3 py-1.5 ${groupBy === 'cosplay' ? 'bg-lilac/50' : 'hover:bg-lilac/20'}`}
              >
                By Cosplay
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[210px] flex-1">
          <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/50" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tab === 'shopping' ? 'Search items, stores, cosplays…' : 'Search reusable wigs, boots, props…'}
            className="w-full rounded-2xl border-2 border-ink/15 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
          />
        </div>
        <select
          aria-label="Filter by category"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as ItemCategory | 'all')}
          className="rounded-2xl border-2 border-ink/15 bg-white px-3 py-2 text-sm"
        >
          <option value="all">All categories</option>
          {ITEM_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        {tab === 'shopping' && (
          <div className="inline-flex overflow-hidden rounded-full border-2 border-ink/15 bg-white text-xs font-semibold">
            {([
              { id: 'all', label: 'All' },
              { id: 'todo', label: 'Need to buy' },
              { id: 'in_progress', label: 'Ordered 📦' },
            ] as const).map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={statusFilter === s.id}
                onClick={() => setStatusFilter(s.id)}
                className={`px-3 py-1.5 ${statusFilter === s.id ? 'bg-sky/50' : 'hover:bg-lilac/20'}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === 'shopping' ? (
        groupedShopping.length === 0 ? (
          <div className="sticker !transform-none flex flex-col items-center gap-3 p-10 text-center">
            <span className="text-5xl" aria-hidden>🎉</span>
            <h2 className="font-display text-2xl">Nothing left to buy!</h2>
            <p className="max-w-md text-sm text-ink/70">
              Any &ldquo;Buy&rdquo; element you add to an active cosplay will automatically show up here grouped by store so you can combine orders.
            </p>
            <Link href="/cosplays"><Button>Go to cosplays 👗</Button></Link>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {groupedShopping.map(([group, groupItems]) => {
              const subtotal = groupItems.reduce((s, i) => s + itemEstimatedCost(i), 0)
              return (
                <section key={group} className="sticker !transform-none p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-ink/10 pb-2">
                    <h2 className="font-display text-xl font-semibold">
                      {groupBy === 'store' ? `🏪 ${group}` : `👗 ${group}`}
                    </h2>
                    <span className="rounded-full bg-lilac/25 px-3 py-0.5 text-xs font-bold">
                      {groupItems.length} item{groupItems.length === 1 ? '' : 's'} · {formatMoney(subtotal, currency)}
                    </span>
                  </div>
                  <ul className="flex flex-col gap-2.5">
                    {groupItems.map((it) => {
                      const cost = it.price != null ? itemCost(it) : it.estimated_price != null ? itemEstimatedCost(it) : null
                      const ordered = it.status === 'in_progress'
                      return (
                        <li key={it.id} className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-ink/10 bg-white p-3">
                          <button
                            type="button"
                            onClick={() => void markStatus(it, 'done')}
                            aria-label={`Mark ${it.name} bought`}
                            title="Mark got it!"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-ink/30 bg-white hover:border-mint hover:bg-mint/40"
                          >
                            <Check size={14} aria-hidden className="text-ink/50" />
                          </button>
                          <div className="min-w-0 flex-1 basis-48">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link href={`/cosplays/${it.cosplay_id}`} className="font-display text-base font-semibold hover:underline">
                                {it.name}
                              </Link>
                              <span className="rounded-full bg-ink/10 px-2 py-0.5 text-[11px] font-semibold">
                                {it.cosplay_name}
                              </span>
                            </div>
                            <p className="text-xs text-ink/70">
                              {cost != null ? `${it.price == null ? 'Est. ' : ''}${formatMoney(cost, currency)}` : 'No price yet'}
                              {it.quantity > 1 ? ` (qty ${it.quantity})` : ''}
                              {it.store && groupBy !== 'store' ? ` · ${it.store}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void markStatus(it, ordered ? 'todo' : 'in_progress')}
                              className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                                ordered ? 'bg-sky/60' : 'bg-butter/70 hover:bg-butter'
                              }`}
                            >
                              {ordered ? '📦 Ordered' : 'Need to buy'}
                            </button>
                            {safeHref(it.url) && (
                              <a
                                href={safeHref(it.url)!}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Open ${it.name} shop link`}
                                className="rounded-full p-2 hover:bg-lilac/25"
                              >
                                <ExternalLink size={16} aria-hidden />
                              </a>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )
            })}
          </div>
        )
      ) : filteredWardrobe.length === 0 ? (
        <div className="sticker !transform-none flex flex-col items-center gap-3 p-10 text-center">
          <span className="text-5xl" aria-hidden>♻️</span>
          <h2 className="font-display text-2xl">Your reusable wardrobe is empty</h2>
          <p className="max-w-md text-sm text-ink/70">
            Whenever you mark an element done on any cosplay, it automatically joins your wardrobe so you can reuse it on future builds!
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredWardrobe.map((w) => {
            const thumb = w.source_photo_path ? getPhotoUrl(w.source_photo_path) : w.image_url
            const expDays = w.expires_on ? daysUntil(w.expires_on) : null
            return (
              <li key={w.id} className="sticker !transform-none flex items-center gap-3 p-3.5">
                {thumb && (
                  <img src={thumb} alt="" className="h-14 w-14 shrink-0 rounded-2xl object-cover" referrerPolicy="no-referrer" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link href={`/cosplays/${w.cosplay_id}`} className="truncate font-display text-base font-semibold hover:underline">
                      {w.name}
                    </Link>
                    {w.reused_from_item_id && (
                      <span className="rounded-full bg-mint/45 px-2 py-0.5 text-[10px] font-bold">♻️ Reused</span>
                    )}
                  </div>
                  <p className="truncate text-xs text-ink/70">
                    {w.source_cosplay_name} · {ITEM_CATEGORIES.find((c) => c.value === w.category)?.label ?? w.category}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                    {w.price != null && <span className="rounded-full bg-lilac/20 px-2 py-0.5">{formatMoney(w.price, currency)}</span>}
                    {w.store && <span className="rounded-full bg-ink/10 px-2 py-0.5">{w.store}</span>}
                    {expDays !== null && (
                      <span className={`rounded-full px-2 py-0.5 ${expDays < 0 ? 'bg-red-100 text-red-700' : expDays <= 30 ? 'bg-butter/70' : 'bg-mint/35'}`}>
                        {expDays < 0 ? '⚠️ Expired' : `⏳ Exp ${w.expires_on}`}
                      </span>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Modal open={sizesOpen} onClose={() => setSizesOpen(false)} title="My Measurements 📏">
        {measurements && MEASUREMENT_LABELS.some(([k]) => Boolean(measurements[k])) ? (
          <div className="flex flex-col gap-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink/60">
              Units: {measurements.unit === 'cm' ? 'Centimeters (cm)' : 'Inches (in)'}
            </p>
            <dl className="grid grid-cols-2 gap-2.5 text-sm">
              {MEASUREMENT_LABELS.map(([key, label]) => {
                const val = measurements[key]
                if (!val) return null
                return (
                  <div key={key} className="rounded-2xl bg-lilac/15 px-3 py-2">
                    <dt className="text-xs text-ink/65">{label}</dt>
                    <dd className="font-display font-semibold">{val}</dd>
                  </div>
                )
              })}
            </dl>
            {measurements.notes && (
              <p className="rounded-2xl bg-butter/30 p-3 text-xs">{measurements.notes}</p>
            )}
            <Link href="/settings" className="text-sm font-semibold underline">Edit measurements in Settings →</Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3 text-sm">
            <p>You haven&apos;t saved your sizing card yet! Add your chest, waist, hips, shoe size, head circumference, and contact lens specs in Settings so they&apos;re always 1 tap away while shopping.</p>
            <Link href="/settings"><Button size="sm">Set up measurements 📏</Button></Link>
          </div>
        )}
      </Modal>
    </div>
  )
}
