'use client'

import { useMemo, useState, useSyncExternalStore, type FormEvent } from 'react'
import { Ruler } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { isMissingSchemaError } from '@/lib/data/errors'
import { updateProfile } from '@/lib/data/profile'
import type { Measurements } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/client'

const LOCAL_KEY = 'costumizer.measurements'
const subscribe = (cb: () => void) => {
  window.addEventListener('storage', cb)
  return () => window.removeEventListener('storage', cb)
}
const getSnapshot = () => { try { return localStorage.getItem(LOCAL_KEY) } catch { return null } }
const getServerSnapshot = () => null

const EMPTY: Measurements = {
  unit: 'in',
  height: '',
  chest: '',
  waist: '',
  hips: '',
  shoulders: '',
  inseam: '',
  shoe_size: '',
  head: '',
  wig_cap: '',
  contacts_bc: '',
  contacts_dia: '',
  contacts_power: '',
  notes: '',
}

export function MeasurementsCard({ initial }: { initial: Measurements | null }) {
  const sb = useMemo(() => createClient(), [])
  const { toast } = useToast()
  const localRaw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  const base = useMemo<Measurements>(() => {
    if (initial) return { ...EMPTY, ...initial }
    if (localRaw) {
      try { return { ...EMPTY, ...(JSON.parse(localRaw) as Partial<Measurements>) } } catch { /* ignore */ }
    }
    return EMPTY
  }, [initial, localRaw])
  const [draft, setDraft] = useState<Partial<Measurements>>({})
  const [saving, setSaving] = useState(false)

  const m: Measurements = { ...base, ...draft }
  const setField = (k: keyof Measurements, v: string) => setDraft((prev) => ({ ...prev, [k]: v }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(m)) } catch { /* ignore */ }
    try {
      await updateProfile(sb, { measurements: m })
      toast({ title: 'Measurements saved!', emoji: '📏' })
    } catch (err) {
      if (isMissingSchemaError(err)) {
        toast({ title: 'Saved locally! Run migration 0010 in Supabase to sync across devices', emoji: '📏' })
      } else {
        toast({ title: "Couldn't save measurements", emoji: '🙈' })
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="sticker !transform-none flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display flex items-center gap-2 text-2xl font-semibold">
            <Ruler size={20} aria-hidden /> My Measurements Card
          </h2>
          <p className="text-xs text-ink/70">Keep your sizing &amp; contact lens specs 1 tap away while shopping or drafting patterns.</p>
        </div>
        <div className="inline-flex overflow-hidden rounded-full border-2 border-ink/15 bg-white text-xs font-semibold">
          {(['in', 'cm'] as const).map((u) => (
            <button
              key={u}
              type="button"
              aria-pressed={m.unit === u}
              onClick={() => setField('unit', u)}
              className={`px-3 py-1 ${m.unit === u ? 'bg-lilac/50' : 'hover:bg-lilac/20'}`}
            >
              {u}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Input label={`Height (${m.unit})`} value={m.height ?? ''} onChange={(e) => setField('height', e.target.value)} placeholder={m.unit === 'cm' ? '168 cm' : '5\'6"'} />
        <Input label={`Chest / Bust (${m.unit})`} value={m.chest ?? ''} onChange={(e) => setField('chest', e.target.value)} />
        <Input label={`Waist (${m.unit})`} value={m.waist ?? ''} onChange={(e) => setField('waist', e.target.value)} />
        <Input label={`Hips (${m.unit})`} value={m.hips ?? ''} onChange={(e) => setField('hips', e.target.value)} />
        <Input label={`Shoulders (${m.unit})`} value={m.shoulders ?? ''} onChange={(e) => setField('shoulders', e.target.value)} />
        <Input label={`Inseam (${m.unit})`} value={m.inseam ?? ''} onChange={(e) => setField('inseam', e.target.value)} />
        <Input label="Shoe Size" value={m.shoe_size ?? ''} onChange={(e) => setField('shoe_size', e.target.value)} placeholder="US 8 / EU 39" />
        <Input label={`Head Circ. (${m.unit})`} value={m.head ?? ''} onChange={(e) => setField('head', e.target.value)} />
        <Input label="Wig Cap Size" value={m.wig_cap ?? ''} onChange={(e) => setField('wig_cap', e.target.value)} placeholder="Standard / Large" />
        <Input label="Contacts Base Curve (BC)" value={m.contacts_bc ?? ''} onChange={(e) => setField('contacts_bc', e.target.value)} placeholder="8.6 mm" />
        <Input label="Contacts Diameter (DIA)" value={m.contacts_dia ?? ''} onChange={(e) => setField('contacts_dia', e.target.value)} placeholder="14.2 mm" />
        <Input label="Contacts Prescription" value={m.contacts_power ?? ''} onChange={(e) => setField('contacts_power', e.target.value)} placeholder="L -1.50 / R -1.75" />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="meas-notes" className="text-sm font-semibold">Sizing notes</label>
        <textarea
          id="meas-notes"
          rows={2}
          value={m.notes ?? ''}
          onChange={(e) => setField('notes', e.target.value)}
          placeholder="Usually Asian size L / US M, prefers stretch fabrics…"
          className="rounded-2xl border-2 border-ink/15 bg-white px-3 py-2 text-sm outline-none focus:border-lilac"
        />
      </div>

      <div>
        <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save measurements 📏'}</Button>
      </div>
    </form>
  )
}
