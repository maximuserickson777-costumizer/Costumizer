'use client'

import { useState, type FormEvent } from 'react'
import { Check, Luggage, Sparkles, Stethoscope, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { isMissingSchemaError } from '@/lib/data/errors'
import { listItems } from '@/lib/data/items'
import { createPackingItems, deletePackingItem, togglePackingItem } from '@/lib/data/packing'
import { listTasks } from '@/lib/data/tasks'
import { CON_EMERGENCY_KIT } from '@/lib/domain/templates'
import type { CosplaySummary, EventPackingItem, PackingCategory } from '@/lib/domain/types'
import type { SupabaseClient } from '@supabase/supabase-js'

const CAT_BADGES: Record<PackingCategory, { label: string; cls: string }> = {
  cosplay: { label: 'Cosplay', cls: 'bg-candy/30' },
  emergency: { label: 'Emergency Kit', cls: 'bg-red-100 text-red-700' },
  personal: { label: 'Personal', cls: 'bg-sky/35' },
  other: { label: 'Other', cls: 'bg-ink/10' },
}

export type EventPackingListProps = {
  sb: SupabaseClient
  eventId: string
  assignedCosplays: CosplaySummary[]
  initialItems: EventPackingItem[]
}

export function EventPackingList({ sb, eventId, assignedCosplays, initialItems }: EventPackingListProps) {
  const { toast } = useToast()
  const [items, setItems] = useState(initialItems)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<PackingCategory>('cosplay')
  const [busy, setBusy] = useState(false)

  const packedCount = items.filter((i) => i.is_packed).length
  const pct = items.length > 0 ? Math.round((packedCount / items.length) * 100) : 0

  const handleErr = (err: unknown, fallback: string) => {
    toast(isMissingSchemaError(err)
      ? { title: 'Run migration 0010_costumizer_pro.sql in Supabase to enable packing lists', emoji: '🛠️' }
      : { title: fallback, emoji: '🙈' })
  }

  async function addManual(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setBusy(true)
    try {
      const created = await createPackingItems(sb, [{
        event_id: eventId,
        category,
        title: title.trim(),
        position: items.length,
      }])
      setItems((prev) => [...prev, ...created])
      setTitle('')
    } catch (err) {
      handleErr(err, "Couldn't add that packing item")
    } finally {
      setBusy(false)
    }
  }

  async function autoFillFromLineup() {
    if (assignedCosplays.length === 0) {
      toast({ title: 'Assign at least one cosplay to this event first 👗', emoji: '✨' })
      return
    }
    setBusy(true)
    try {
      const existingTitles = new Set(items.map((i) => i.title.toLowerCase()))
      const toAdd: { event_id: string; cosplay_id: string; category: PackingCategory; title: string; position: number }[] = []
      let pos = items.length
      for (const c of assignedCosplays) {
        const [cItems, cTasks] = await Promise.all([
          listItems(sb, c.id).catch(() => []),
          listTasks(sb, c.id).catch(() => []),
        ])
        for (const el of cItems) {
          const label = `${c.character_name}: ${el.name}`
          if (!existingTitles.has(label.toLowerCase())) {
            existingTitles.add(label.toLowerCase())
            toAdd.push({ event_id: eventId, cosplay_id: c.id, category: 'cosplay', title: label, position: pos++ })
          }
        }
        for (const t of cTasks) {
          const label = `${c.character_name}: ${t.title}`
          if (!existingTitles.has(label.toLowerCase())) {
            existingTitles.add(label.toLowerCase())
            toAdd.push({ event_id: eventId, cosplay_id: c.id, category: 'cosplay', title: label, position: pos++ })
          }
        }
      }
      if (toAdd.length === 0) {
        toast({ title: 'Everything from your lineup is already on the packing list!', emoji: '✅' })
        return
      }
      const created = await createPackingItems(sb, toAdd)
      setItems((prev) => [...prev, ...created])
      toast({ title: `Added ${created.length} lineup items to pack!`, emoji: '🧳' })
    } catch (err) {
      handleErr(err, "Couldn't auto-fill packing list")
    } finally {
      setBusy(false)
    }
  }

  async function addEmergencyKit() {
    setBusy(true)
    try {
      const existingTitles = new Set(items.map((i) => i.title.toLowerCase()))
      const toAdd = CON_EMERGENCY_KIT
        .filter((k) => !existingTitles.has(k.title.toLowerCase()))
        .map((k, idx) => ({
          event_id: eventId,
          category: k.category,
          title: k.title,
          position: items.length + idx,
        }))
      if (toAdd.length === 0) {
        toast({ title: 'Emergency kit is already in your packing list!', emoji: '🩹' })
        return
      }
      const created = await createPackingItems(sb, toAdd)
      setItems((prev) => [...prev, ...created])
      toast({ title: `Added ${created.length} Con Emergency Kit essentials!`, emoji: '🩹' })
    } catch (err) {
      handleErr(err, "Couldn't add emergency kit")
    } finally {
      setBusy(false)
    }
  }

  async function toggle(item: EventPackingItem) {
    const next = !item.is_packed
    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, is_packed: next } : x)))
    try {
      await togglePackingItem(sb, item.id, next)
    } catch (err) {
      setItems((prev) => prev.map((x) => (x.id === item.id ? item : x)))
      handleErr(err, "Couldn't update that item")
    }
  }

  async function remove(item: EventPackingItem) {
    const before = items
    setItems((prev) => prev.filter((x) => x.id !== item.id))
    try {
      await deletePackingItem(sb, item.id)
    } catch (err) {
      setItems(before)
      handleErr(err, "Couldn't delete that item")
    }
  }

  return (
    <section aria-labelledby="packing-h" className="sticker !transform-none flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="packing-h" className="font-display flex items-center gap-2 text-2xl font-semibold">
            <Luggage size={22} aria-hidden /> Packing List &amp; Emergency Kit
          </h2>
          <p className="text-sm text-ink/70">Never leave a wig cap, prop sword, or safety pin behind.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void autoFillFromLineup()}>
            <Sparkles size={15} aria-hidden /> Auto-fill from lineup
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void addEmergencyKit()}>
            <Stethoscope size={15} aria-hidden /> + Emergency kit
          </Button>
        </div>
      </div>

      {items.length > 0 && (
        <div>
          <div className="mb-1 flex justify-between text-xs font-semibold">
            <span>{packedCount} of {items.length} packed</span>
            <span>{pct}%</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-mint transition-[width] duration-500" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      <form onSubmit={addManual} className="flex flex-wrap items-end gap-2">
        <div className="min-w-[200px] flex-1">
          <Input
            label="Add packing item"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Wig stand, lint roller, spare boots…"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="pack-cat" className="text-sm font-semibold">Category</label>
          <select
            id="pack-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value as PackingCategory)}
            className="rounded-2xl border-2 border-ink/15 bg-white px-3 py-2.5 text-sm"
          >
            <option value="cosplay">Cosplay</option>
            <option value="emergency">Emergency Kit</option>
            <option value="personal">Personal</option>
            <option value="other">Other</option>
          </select>
        </div>
        <Button type="submit" disabled={busy || !title.trim()}>Add ➕</Button>
      </form>

      {items.length === 0 ? (
        <p className="py-2 text-center text-sm text-ink/60">
          Click <strong>Auto-fill from lineup</strong> or <strong>+ Emergency kit</strong> to build your packing checklist in one click!
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => {
            const badge = CAT_BADGES[item.category] ?? CAT_BADGES.other
            return (
              <li
                key={item.id}
                className={`flex items-center gap-3 rounded-2xl border-2 border-ink/10 bg-white px-3 py-2 ${item.is_packed ? 'opacity-65' : ''}`}
              >
                <label className="relative inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center">
                  <input
                    type="checkbox"
                    checked={item.is_packed}
                    onChange={() => void toggle(item)}
                    aria-label={`Pack ${item.title}`}
                    className="peer h-6 w-6 cursor-pointer appearance-none rounded-full border-2 border-ink/30 bg-white checked:border-mint checked:bg-mint"
                  />
                  <Check size={14} strokeWidth={3} aria-hidden className="pointer-events-none absolute text-ink opacity-0 peer-checked:opacity-100" />
                </label>
                <span className={`min-w-0 flex-1 text-sm font-medium ${item.is_packed ? 'line-through' : ''}`}>
                  {item.title}
                </span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}>{badge.label}</span>
                <button
                  type="button"
                  onClick={() => void remove(item)}
                  aria-label={`Remove ${item.title}`}
                  className="rounded-full p-1.5 text-red-600 hover:bg-red-100"
                >
                  <Trash2 size={14} aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
