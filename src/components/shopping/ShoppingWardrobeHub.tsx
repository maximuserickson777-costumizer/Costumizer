'use client'
/* eslint-disable @next/next/no-img-element */

import Link from 'next/link'
import { useCallback, useMemo, useState } from 'react'
import { Check, ExternalLink, Plus, Recycle, RotateCcw, Ruler, Search, ShoppingBag, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ImageLightbox } from '@/components/ui/ImageLightbox'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { celebrate } from '@/components/fun/celebrate'
import { createItem, updateItem } from '@/lib/data/items'
import { refPhotoUrl } from '@/lib/data/photos'
import { coverUrl } from '@/lib/data/storage'
import { frameImageStyle } from '@/lib/domain/image-frame'
import { formatMoney, itemCost, itemEstimatedCost } from '@/lib/domain/progress'
import {
  ITEM_CATEGORIES,
  type ItemCategory,
  type ItemStatus,
  type Measurements,
  type ShoppingItem,
  type WardrobeItem,
} from '@/lib/domain/types'
import { safeHref } from '@/lib/safe-href'
import { createClient } from '@/lib/supabase/client'

export type CosplayOption = {
  id: string
  character_name: string
  series: string | null
  variant: string | null
  color: string | null
  cover_image_path: string | null
  is_archived: boolean
}

export type ShoppingWardrobeHubProps = {
  initialShopping: ShoppingItem[]
  initialWardrobe: WardrobeItem[]
  cosplays: CosplayOption[]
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
  cosplays,
  currency,
  measurements,
}: ShoppingWardrobeHubProps) {
  const sb = useMemo(() => createClient(), [])
  const { toast } = useToast()
  const [tab, setTab] = useState<'shopping' | 'wardrobe'>('shopping')
  const [shopping, setShopping] = useState(initialShopping)
  const [wardrobe, setWardrobe] = useState(() => initialWardrobe.filter((w) => w.category !== 'materials'))
  const [groupBy, setGroupBy] = useState<'store' | 'cosplay'>('store')
  const [statusFilter, setStatusFilter] = useState<'active' | 'done' | 'all'>('active')
  const [query, setQuery] = useState('')
  const [catFilter, setCatFilter] = useState<ItemCategory | 'all'>('all')
  const [sizesOpen, setSizesOpen] = useState(false)
  const [lastCompleted, setLastCompleted] = useState<{ item: ShoppingItem; prevStatus: ItemStatus } | null>(null)

  // Wardrobe detail & add-to-cosplay modal state
  const [inspectingStash, setInspectingStash] = useState<WardrobeItem | null>(null)
  const [assigningStash, setAssigningStash] = useState<WardrobeItem | null>(null)
  const [cosplaySearch, setCosplaySearch] = useState('')
  const [keepOriginalPrice, setKeepOriginalPrice] = useState(false)
  const [addingToId, setAddingToId] = useState<string | null>(null)
  const [previewImg, setPreviewImg] = useState<{ url: string; alt: string } | null>(null)

  const getPhotoUrl = useCallback((path: string) => refPhotoUrl(sb, path), [sb])

  /** For Shopping rows: show item ref photo → image_url → cosplay cover. */
  const resolveShoppingThumb = useCallback(
    (item: Pick<ShoppingItem, 'source_photo_path' | 'source_photo_frame' | 'image_url' | 'cosplay_cover_path' | 'cosplay_cover_frame'>) => {
      if (item.source_photo_path) return { url: getPhotoUrl(item.source_photo_path), frame: item.source_photo_frame }
      if (item.image_url) return { url: item.image_url, frame: null }
      if (item.cosplay_cover_path) {
        const u = coverUrl(sb, item.cosplay_cover_path)
        if (u) return { url: u, frame: item.cosplay_cover_frame }
      }
      return null
    },
    [getPhotoUrl, sb],
  )

  /** For Wardrobe Stash cards: ONLY show the element's own attached photo (stay blank if none). */
  const resolveWardrobeThumb = useCallback(
    (item: Pick<WardrobeItem, 'source_photo_path' | 'source_photo_frame' | 'image_url'>) => {
      if (item.source_photo_path) return { url: getPhotoUrl(item.source_photo_path), frame: item.source_photo_frame }
      if (item.image_url) return { url: item.image_url, frame: null }
      return null
    },
    [getPhotoUrl],
  )

  const activeBuyCount = useMemo(() => shopping.filter((i) => i.status !== 'done').length, [shopping])
  const completedBuyCount = useMemo(() => shopping.filter((i) => i.status === 'done').length, [shopping])

  const filteredShopping = useMemo(() => {
    const q = query.trim().toLowerCase()
    return shopping.filter((it) => {
      if (statusFilter === 'active' && it.status === 'done') return false
      if (statusFilter === 'done' && it.status !== 'done') return false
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
    () => filteredShopping.filter((it) => it.status !== 'done').reduce((sum, it) => sum + itemEstimatedCost(it), 0),
    [filteredShopping],
  )

  const filteredWardrobe = useMemo(() => {
    const q = query.trim().toLowerCase()
    return wardrobe.filter((w) => {
      if (w.category === 'materials') return false
      if (catFilter !== 'all' && w.category !== catFilter) return false
      if (!q) return true
      return (
        w.name.toLowerCase().includes(q) ||
        w.source_cosplay_name.toLowerCase().includes(q) ||
        (w.store?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [wardrobe, catFilter, query])

  const filteredCosplays = useMemo(() => {
    const q = cosplaySearch.trim().toLowerCase()
    return cosplays.filter((c) => {
      if (!q) return true
      return (
        c.character_name.toLowerCase().includes(q) ||
        (c.series?.toLowerCase().includes(q) ?? false) ||
        (c.variant?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [cosplays, cosplaySearch])

  async function markStatus(item: ShoppingItem, nextStatus: ItemStatus) {
    const prevStatus = item.status
    const prevShopping = shopping
    setShopping((prev) => prev.map((x) => (x.id === item.id ? { ...x, status: nextStatus } : x)))
    try {
      await updateItem(sb, item.id, { status: nextStatus })
      if (nextStatus === 'done') {
        setLastCompleted({ item, prevStatus })
        void celebrate('small')
        toast({ title: `${item.name} marked Got it!`, emoji: '🛍️' })
      } else {
        if (lastCompleted?.item.id === item.id) setLastCompleted(null)
        toast({ title: `${item.name} moved back to To buy`, emoji: '↩️' })
      }
    } catch {
      setShopping(prevShopping)
      toast({ title: "Couldn't update that item", emoji: '🙈' })
    }
  }

  async function saveToWardrobeFromShop(item: ShoppingItem) {
    if (item.category === 'materials') return
    try {
      const saved = await updateItem(sb, item.id, { in_wardrobe: true })
      setShopping((prev) => prev.map((x) => (x.id === item.id ? { ...x, in_wardrobe: true } : x)))
      setWardrobe((prev) => {
        if (prev.some((w) => w.id === saved.id)) return prev
        return [
          {
            ...saved,
            source_cosplay_name: item.cosplay_name,
            source_cosplay_series: item.cosplay_series,
            source_photo_path: item.source_photo_path ?? null,
            source_photo_frame: item.source_photo_frame ?? null,
          },
          ...prev,
        ]
      })
      toast({ title: `${item.name} saved to Wardrobe Stash ♻️`, emoji: '✨' })
    } catch {
      toast({ title: "Couldn't save to wardrobe — make sure migration 0014 is run", emoji: '🙈' })
    }
  }

  async function removeFromWardrobe(w: WardrobeItem) {
    const prevWardrobe = wardrobe
    setWardrobe((prev) => prev.filter((x) => x.id !== w.id))
    if (inspectingStash?.id === w.id) setInspectingStash(null)
    try {
      await updateItem(sb, w.id, { in_wardrobe: false })
      toast({ title: `Removed ${w.name} from Wardrobe Stash (kept on ${w.source_cosplay_name})`, emoji: '👗' })
    } catch {
      setWardrobe(prevWardrobe)
      toast({ title: "Couldn't remove from wardrobe — make sure migration 0014 is run", emoji: '🙈' })
    }
  }

  async function addStashToCosplay(cosplay: CosplayOption) {
    if (!assigningStash) return
    setAddingToId(cosplay.id)
    try {
      const thumb = assigningStash.source_photo_path ? getPhotoUrl(assigningStash.source_photo_path) : assigningStash.image_url
      await createItem(sb, {
        cosplay_id: cosplay.id,
        name: assigningStash.name,
        mode: assigningStash.mode,
        category: assigningStash.category,
        quantity: assigningStash.quantity,
        price: keepOriginalPrice ? assigningStash.price : 0,
        estimated_price: null,
        shipping_cost: null,
        reused_from_item_id: assigningStash.reused_from_item_id ?? assigningStash.id,
        in_wardrobe: false,
        status: 'done',
        url: assigningStash.mode === 'buy' ? assigningStash.url : null,
        store: assigningStash.mode === 'buy' ? assigningStash.store : null,
        image_url: thumb,
        notes: assigningStash.notes
          ? `${assigningStash.notes} (Reused from ${assigningStash.source_cosplay_name})`
          : `Reused from ${assigningStash.source_cosplay_name}`,
      })
      toast({ title: `Added ${assigningStash.name} to ${cosplay.character_name}!`, emoji: '♻️' })
      setAssigningStash(null)
      setCosplaySearch('')
    } catch {
      toast({ title: "Couldn't add that item to the cosplay", emoji: '🙈' })
    } finally {
      setAddingToId(null)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">Shop &amp; Wardrobe 🛍️</h1>
          <p className="text-sm text-ink/70">
            Bundle orders across all active cosplays, or browse items you&apos;ve saved to your reusable Wardrobe Stash.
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
            <ShoppingBag size={16} aria-hidden /> To Buy ({activeBuyCount})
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

      {tab === 'shopping' && lastCompleted && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-mint bg-mint/25 px-4 py-2.5 text-sm">
          <span>
            ✅ Marked <strong>{lastCompleted.item.name}</strong> as Got it!
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {lastCompleted.item.category !== 'materials' && !lastCompleted.item.in_wardrobe && (
              <Button size="sm" variant="secondary" onClick={() => void saveToWardrobeFromShop(lastCompleted.item)}>
                <Recycle size={14} aria-hidden /> Save to wardrobe
              </Button>
            )}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void markStatus({ ...lastCompleted.item, status: 'done' }, lastCompleted.prevStatus)}
            >
              <RotateCcw size={14} aria-hidden /> Undo
            </Button>
            <button
              type="button"
              onClick={() => setLastCompleted(null)}
              className="rounded-full px-2 py-1 text-xs font-semibold hover:bg-ink/10"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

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
          {(tab === 'wardrobe' ? ITEM_CATEGORIES.filter((c) => c.value !== 'materials') : ITEM_CATEGORIES).map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
        {tab === 'shopping' && (
          <div className="inline-flex flex-wrap overflow-hidden rounded-full border-2 border-ink/15 bg-white text-xs font-semibold">
            {([
              { id: 'active', label: `To buy (${activeBuyCount})` },
              { id: 'done', label: `Got it! ✅ (${completedBuyCount})` },
              { id: 'all', label: 'All' },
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
            <span className="text-5xl" aria-hidden>{statusFilter === 'done' ? '🛍️' : '🎉'}</span>
            <h2 className="font-display text-2xl">
              {statusFilter === 'done' ? 'No bought items yet' : 'Nothing left to buy!'}
            </h2>
            <p className="max-w-md text-sm text-ink/70">
              {completedBuyCount > 0 && statusFilter !== 'done'
                ? 'All your active Buy items are checked off! Switch to "Got it! ✅" anytime to review or uncheck them.'
                : 'Any "Buy" element you add to an active cosplay will automatically show up here grouped by store so you can combine orders.'}
            </p>
            <div className="flex flex-wrap gap-2">
              {completedBuyCount > 0 && statusFilter !== 'done' && (
                <Button variant="secondary" onClick={() => setStatusFilter('done')}>View bought items ({completedBuyCount})</Button>
              )}
              <Link href="/cosplays"><Button>Go to cosplays 👗</Button></Link>
            </div>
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
                      const done = it.status === 'done'
                      const thumb = resolveShoppingThumb(it)
                      return (
                        <li
                          key={it.id}
                          className={`flex flex-wrap items-center gap-3 rounded-2xl border-2 border-ink/10 bg-white p-3 ${done ? 'opacity-75' : ''}`}
                        >
                          <button
                            type="button"
                            onClick={() => void markStatus(it, done ? 'todo' : 'done')}
                            aria-pressed={done}
                            aria-label={done ? `Mark ${it.name} not bought yet` : `Mark ${it.name} bought`}
                            title={done ? 'Uncheck — move back to To buy' : 'Mark got it!'}
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition ${
                              done
                                ? 'border-mint bg-mint text-ink hover:opacity-80'
                                : 'border-ink/30 bg-white hover:border-mint hover:bg-mint/40'
                            }`}
                          >
                            <Check size={14} strokeWidth={3} aria-hidden className={done ? 'text-ink' : 'text-ink/40'} />
                          </button>
                          {thumb && (
                            <button
                              type="button"
                              onClick={() => setPreviewImg({ url: thumb.url, alt: `${it.name} (${it.cosplay_name})` })}
                              aria-label={`View reference photo for ${it.name}`}
                              className="relative h-12 w-12 shrink-0 cursor-zoom-in overflow-hidden rounded-xl border border-ink/10 bg-lilac/15 transition hover:ring-2 hover:ring-candy"
                            >
                              <img
                                src={thumb.url}
                                alt=""
                                style={frameImageStyle(thumb.frame)}
                                className="h-full w-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            </button>
                          )}
                          <div className="min-w-0 flex-1 basis-48">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/cosplays/${it.cosplay_id}`}
                                className={`font-display text-base font-semibold hover:underline ${done ? 'line-through' : ''}`}
                              >
                                {it.name}
                              </Link>
                              <span className="rounded-full bg-ink/10 px-2 py-0.5 text-[11px] font-semibold">
                                {it.cosplay_name}
                              </span>
                            </div>
                            <p className="text-xs text-ink/70">
                              {cost != null ? `${it.price == null ? 'Budget ' : ''}${formatMoney(cost, currency)}` : 'No price yet'}
                              {it.quantity > 1 ? ` (qty ${it.quantity})` : ''}
                              {it.store && groupBy !== 'store' ? ` · ${it.store}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {done && (
                              <button
                                type="button"
                                onClick={() => void markStatus(it, 'todo')}
                                className="inline-flex items-center gap-1 rounded-full bg-mint/55 px-3 py-1 text-xs font-bold hover:bg-butter/70"
                                title="Click to move back to To buy"
                              >
                                <RotateCcw size={12} aria-hidden /> Undo
                              </button>
                            )}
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
          <h2 className="font-display text-2xl">Your Wardrobe Stash is empty</h2>
          <p className="max-w-md text-sm text-ink/70">
            Finished a reusable piece like boots, a wig, or a prop? Click <strong>+ Wardrobe</strong> on any done element inside a cosplay to save it here (materials are excluded).
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredWardrobe.map((w) => {
            const thumb = resolveWardrobeThumb(w)
            return (
              <li
                key={w.id}
                onClick={() => setInspectingStash(w)}
                className="sticker !transform-none flex cursor-pointer flex-col gap-3 p-3.5 transition hover:border-lilac"
              >
                <div className="flex items-center gap-3">
                  {thumb && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setPreviewImg({ url: thumb.url, alt: w.name }) }}
                      aria-label={`View photo for ${w.name}`}
                      className="h-14 w-14 shrink-0 cursor-zoom-in overflow-hidden rounded-2xl border border-ink/10 bg-lilac/15 transition hover:ring-2 hover:ring-candy"
                    >
                      <img
                        src={thumb.url}
                        alt=""
                        style={frameImageStyle(thumb.frame)}
                        className="h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </button>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate font-display text-base font-semibold">{w.name}</span>
                      {w.reused_from_item_id && (
                        <span className="rounded-full bg-mint/45 px-2 py-0.5 text-[10px] font-bold">♻️ Reused</span>
                      )}
                    </div>
                    <p className="truncate text-xs text-ink/70">
                      {ITEM_CATEGORIES.find((c) => c.value === w.category)?.label ?? w.category} · from {w.source_cosplay_name}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                      {w.price != null && <span className="rounded-full bg-lilac/20 px-2 py-0.5">{formatMoney(w.price, currency)}</span>}
                      {w.store && w.mode === 'buy' && <span className="rounded-full bg-ink/10 px-2 py-0.5">{w.store}</span>}
                    </div>
                  </div>
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-ink/10 pt-2.5" onClick={(e) => e.stopPropagation()}>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => { setAssigningStash(w); setKeepOriginalPrice(false) }}
                  >
                    <Plus size={14} aria-hidden /> Add to cosplay
                  </Button>
                  <button
                    type="button"
                    onClick={() => void removeFromWardrobe(w)}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-100"
                    title="Remove from Wardrobe Stash (keeps this element on its cosplay)"
                  >
                    <Trash2 size={13} aria-hidden /> Remove
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {/* Element info modal when clicking a wardrobe item */}
      <Modal
        open={!!inspectingStash}
        onClose={() => setInspectingStash(null)}
        title={inspectingStash?.name ?? 'Wardrobe item'}
      >
        {inspectingStash && (() => {
          const thumb = resolveWardrobeThumb(inspectingStash)
          return (
            <div className="flex flex-col gap-4">
              {thumb && (
                <button
                  type="button"
                  onClick={() => setPreviewImg({ url: thumb.url, alt: inspectingStash.name })}
                  className="mx-auto aspect-square w-48 cursor-zoom-in overflow-hidden rounded-2xl border-2 border-ink/10"
                >
                  <img src={thumb.url} alt={inspectingStash.name} style={frameImageStyle(thumb.frame)} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                </button>
              )}
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-2xl bg-lilac/15 px-3 py-2">
                  <dt className="text-xs text-ink/60">Category</dt>
                  <dd className="font-semibold">{ITEM_CATEGORIES.find((c) => c.value === inspectingStash.category)?.label ?? inspectingStash.category}</dd>
                </div>
                <div className="rounded-2xl bg-lilac/15 px-3 py-2">
                  <dt className="text-xs text-ink/60">Type</dt>
                  <dd className="font-semibold">{inspectingStash.mode === 'buy' ? '🛒 Bought' : '🪡 Made'}</dd>
                </div>
                <div className="rounded-2xl bg-lilac/15 px-3 py-2">
                  <dt className="text-xs text-ink/60">Price</dt>
                  <dd className="font-semibold">{inspectingStash.price != null ? formatMoney(inspectingStash.price, currency) : '—'}</dd>
                </div>
                <div className="rounded-2xl bg-lilac/15 px-3 py-2">
                  <dt className="text-xs text-ink/60">Originally from</dt>
                  <dd className="truncate font-semibold">
                    <Link href={`/cosplays/${inspectingStash.cosplay_id}`} className="underline">
                      {inspectingStash.source_cosplay_name}
                    </Link>
                  </dd>
                </div>
              </dl>
              {inspectingStash.mode === 'buy' && (inspectingStash.store || safeHref(inspectingStash.url)) && (
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  {inspectingStash.store && <span className="font-semibold">🏪 {inspectingStash.store}</span>}
                  {safeHref(inspectingStash.url) && (
                    <a href={safeHref(inspectingStash.url)!} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold underline">
                      Open shop link <ExternalLink size={14} aria-hidden />
                    </a>
                  )}
                </div>
              )}
              {inspectingStash.notes && (
                <p className="whitespace-pre-wrap rounded-2xl bg-butter/25 p-3 text-sm">{inspectingStash.notes}</p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-3">
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => void removeFromWardrobe(inspectingStash)}
                >
                  <Trash2 size={14} aria-hidden /> Remove from wardrobe
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    const target = inspectingStash
                    setInspectingStash(null)
                    setAssigningStash(target)
                    setKeepOriginalPrice(false)
                  }}
                >
                  <Plus size={14} aria-hidden /> Add to cosplay
                </Button>
              </div>
            </div>
          )
        })()}
      </Modal>

      <Modal
        open={!!assigningStash}
        onClose={() => { setAssigningStash(null); setCosplaySearch('') }}
        title={assigningStash ? `Add "${assigningStash.name}" to a cosplay ♻️` : 'Add to cosplay'}
      >
        {assigningStash && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-ink/75">
              Pick a cosplay to add this wardrobe item to.
            </p>
            <label className="inline-flex w-fit cursor-pointer items-center gap-2 text-xs font-semibold text-ink/75">
              <input
                type="checkbox"
                checked={keepOriginalPrice}
                onChange={(e) => setKeepOriginalPrice(e.target.checked)}
                className="h-4 w-4 rounded accent-candy"
              />
              Count original price toward cosplay budget (unchecked = $0 already owned)
            </label>
            {cosplays.length > 4 && (
              <input
                type="search"
                value={cosplaySearch}
                onChange={(e) => setCosplaySearch(e.target.value)}
                placeholder="Filter your cosplays…"
                className="rounded-2xl border-2 border-ink/15 bg-white px-3 py-2 text-sm outline-none focus:border-lilac"
              />
            )}
            {filteredCosplays.length === 0 ? (
              <p className="py-4 text-center text-sm text-ink/60">No cosplays found — create one first!</p>
            ) : (
              <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1">
                {filteredCosplays.map((c) => {
                  const thumb = coverUrl(sb, c.cover_image_path)
                  return (
                    <li key={c.id} className="flex items-center justify-between gap-3 rounded-2xl border-2 border-ink/10 bg-white p-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        {thumb ? (
                          <img src={thumb} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />
                        ) : (
                          <span
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display font-bold text-ink"
                            style={{ background: c.color ?? 'var(--color-lilac)' }}
                          >
                            {c.character_name.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-semibold">
                            {[c.character_name, c.variant].filter(Boolean).join(' · ')}
                          </p>
                          <p className="truncate text-xs text-ink/65">
                            {c.series || 'Cosplay'}
                          </p>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        disabled={addingToId !== null}
                        onClick={() => void addStashToCosplay(c)}
                      >
                        {addingToId === c.id ? 'Adding…' : '＋ Add'}
                      </Button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
      </Modal>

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

      <ImageLightbox
        open={!!previewImg}
        images={previewImg ? [previewImg] : []}
        index={0}
        onIndexChange={() => {}}
        onClose={() => setPreviewImg(null)}
      />
    </div>
  )
}
