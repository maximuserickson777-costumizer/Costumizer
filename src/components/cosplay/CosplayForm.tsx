'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { createCosplay, updateCosplay } from '@/lib/data/cosplays'
import { uploadCover } from '@/lib/data/storage'
import { createClient } from '@/lib/supabase/client'
import { CoverUpload } from './CoverUpload'

export const ACCENT_COLORS = ['#ff8fc7', '#b8a4ff', '#8fe3c8', '#8fd3ff', '#ffe08f', '#ffb38f']

export function CosplayForm({ currency }: { currency: string }) {
  const router = useRouter()
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [series, setSeries] = useState('')
  const [variant, setVariant] = useState('')
  const [budget, setBudget] = useState('')
  const [deadline, setDeadline] = useState('')
  const [color, setColor] = useState(ACCENT_COLORS[0])
  const [notes, setNotes] = useState('')
  const [cover, setCover] = useState<File | null>(null)
  const [nameError, setNameError] = useState<string | undefined>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) { setNameError('Every cosplay needs a character name ✨'); return }
    setNameError(undefined)
    setError(null)
    setSaving(true)
    try {
      const sb = createClient()
      const budgetNum = budget.trim() === '' ? null : Number(budget)
      if (budgetNum !== null && (!Number.isFinite(budgetNum) || budgetNum < 0)) throw new Error('Budget should be a positive number 💰')
      const created = await createCosplay(sb, {
        character_name: name.trim(),
        series: series.trim() || null,
        variant: variant.trim() || null,
        notes: notes.trim() || null,
        budget: budgetNum,
        deadline: deadline || null,
        color,
      })
      if (cover) {
        try {
          const path = await uploadCover(sb, created.user_id, created.id, cover)
          await updateCosplay(sb, created.id, { cover_image_path: path })
        } catch {
          toast({ title: "Cosplay saved, but the cover didn't upload — add it later", emoji: '🙈' })
        }
      }
      toast({ title: `${created.character_name} is on the list!`, emoji: '🎉' })
      router.push(`/cosplays/${created.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong saving that 😿')
      setSaving(false)
    }
  }

  return (
    <Card>
      <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
        <Input label="Character name" required value={name} onChange={(e) => setName(e.target.value)} error={nameError} placeholder="Sailor Moon" />
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="Series" value={series} onChange={(e) => setSeries(e.target.value)} placeholder="Sailor Moon" />
          <Input label="Variant" value={variant} onChange={(e) => setVariant(e.target.value)} placeholder="Super S, casual, …" />
          <Input label={`Budget (${currency})`} type="number" inputMode="decimal" min="0" step="0.01" value={budget} onChange={(e) => setBudget(e.target.value)} />
          <Input label="Deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </div>
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Accent color</legend>
          <div className="flex flex-wrap gap-2">
            {ACCENT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Accent color ${c}`}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className={`h-9 w-9 rounded-full border-2 transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${color === c ? 'scale-110 border-ink ring-4 ring-white' : 'border-white'}`}
                style={{ background: c }}
              />
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col gap-1">
          <label htmlFor="cosplay-notes" className="text-sm font-semibold">Notes</label>
          <textarea
            id="cosplay-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)}
            className="rounded-2xl border-2 border-ink/15 bg-white px-4 py-2.5 outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
          />
        </div>
        <CoverUpload file={cover} onChange={setCover} name={name} />
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-3">
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Create cosplay ✨'}</Button>
          <Button variant="ghost" onClick={() => router.push('/cosplays')} disabled={saving}>Cancel</Button>
        </div>
      </form>
    </Card>
  )
}
