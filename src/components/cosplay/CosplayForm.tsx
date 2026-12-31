'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { createCosplay, updateCosplay } from '@/lib/data/cosplays'
import type { Cosplay, ImageFrame } from '@/lib/domain/types'
import { validateLifecycleDates } from '@/lib/data/cosplay-helpers'
import { DEFAULT_FRAME } from '@/lib/domain/image-frame'
import { todayLocal } from '@/lib/domain/progress'
import { uploadCover } from '@/lib/data/storage'
import { createClient } from '@/lib/supabase/client'
import { CoverUpload } from './CoverUpload'

export const ACCENT_COLORS = ['#ff8fc7', '#b8a4ff', '#8fe3c8', '#8fd3ff', '#ffe08f', '#ffb38f']

export type CosplayFormProps = {
  currency: string
  /** Edit mode: prefill from this cosplay, save in place, and only expose date fields allowed for its current stage. */
  cosplay?: Cosplay
  onSaved?: (c: Cosplay) => void
  onCancel?: () => void
}

export function CosplayForm({ currency, cosplay, onSaved, onCancel }: CosplayFormProps) {
  const editing = !!cosplay
  const router = useRouter()
  const { toast } = useToast()
  const [name, setName] = useState(cosplay?.character_name ?? '')
  const [series, setSeries] = useState(cosplay?.series ?? '')
  const [variant, setVariant] = useState(cosplay?.variant ?? '')
  const [initialStage, setInitialStage] = useState<'planning' | 'in_progress'>('planning')
  const [budget, setBudget] = useState(cosplay?.budget != null ? String(cosplay.budget) : '')
  const [deadline, setDeadline] = useState(cosplay?.deadline ?? '')
  const [startedAt, setStartedAt] = useState(cosplay?.started_at ?? todayLocal())
  const [finishedAt, setFinishedAt] = useState(cosplay?.finished_at ?? '')
  const [color, setColor] = useState(cosplay?.color ?? ACCENT_COLORS[0])
  const [notes, setNotes] = useState(cosplay?.notes ?? '')
  const [cover, setCover] = useState<File | null>(null)
  const [coverFrame, setCoverFrame] = useState<ImageFrame>({ ...DEFAULT_FRAME })
  const [nameError, setNameError] = useState<string | undefined>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canEditStart = editing && (cosplay.status === 'in_progress' || cosplay.status === 'completed')
  const canEditFinish = editing && cosplay.status === 'completed'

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
      const baseInput = {
        character_name: name.trim(),
        series: series.trim() || null,
        variant: variant.trim() || null,
        notes: notes.trim() || null,
        budget: budgetNum,
        deadline: deadline || null,
        color,
      }
      if (cosplay) {
        const nextStart = canEditStart ? (startedAt || null) : cosplay.started_at
        const nextFinish = canEditFinish ? (finishedAt || null) : cosplay.finished_at
        const dateProblem = validateLifecycleDates(cosplay.status, nextStart ?? '', nextFinish ?? '')
        if (dateProblem) throw new Error(dateProblem)
        const saved = await updateCosplay(sb, cosplay.id, {
          ...baseInput,
          ...(canEditStart ? { started_at: nextStart } : {}),
          ...(canEditFinish ? { finished_at: nextFinish } : {}),
        })
        toast({ title: 'Saved!', emoji: '💾' })
        onSaved?.(saved)
        setSaving(false)
        return
      }
      const createStart = initialStage === 'in_progress' ? (startedAt || todayLocal()) : null
      if (createStart && createStart > todayLocal()) throw new Error("Start date can't be in the future")
      const created = await createCosplay(sb, {
        ...baseInput,
        status: initialStage,
        started_at: createStart,
      })
      if (cover) {
        try {
          const path = await uploadCover(sb, created.user_id, created.id, cover)
          await updateCosplay(sb, created.id, { cover_image_path: path, cover_frame: coverFrame }).catch(async () => {
            await updateCosplay(sb, created.id, { cover_image_path: path })
          })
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
        {!editing && (
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">Where are you at with this cosplay?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={initialStage === 'planning'}
                onClick={() => setInitialStage('planning')}
                className={`rounded-2xl border-2 p-3 text-left transition ${
                  initialStage === 'planning'
                    ? 'border-butter bg-butter/35 shadow-xs'
                    : 'border-ink/10 bg-white/70 hover:border-lilac'
                }`}
              >
                <span className="font-display block text-base font-semibold">💡 Idea (planning)</span>
                <span className="text-xs text-ink/70">Plan elements, references &amp; events before you start crafting.</span>
              </button>
              <button
                type="button"
                aria-pressed={initialStage === 'in_progress'}
                onClick={() => setInitialStage('in_progress')}
                className={`rounded-2xl border-2 p-3 text-left transition ${
                  initialStage === 'in_progress'
                    ? 'border-sky bg-sky/35 shadow-xs'
                    : 'border-ink/10 bg-white/70 hover:border-lilac'
                }`}
              >
                <span className="font-display block text-base font-semibold">✂️ Already in progress</span>
                <span className="text-xs text-ink/70">Start checking off elements, timing crafting &amp; logging WIPs right away.</span>
              </button>
            </div>
          </fieldset>
        )}

        <Input label="Character name" required value={name} onChange={(e) => setName(e.target.value)} error={nameError} placeholder="Sailor Moon" />
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="Series" value={series} onChange={(e) => setSeries(e.target.value)} placeholder="Sailor Moon" />
          <Input label="Variant" value={variant} onChange={(e) => setVariant(e.target.value)} placeholder="Super S, casual, …" />
          {!editing && initialStage === 'in_progress' && (
            <Input label="Started on" type="date" max={todayLocal()} value={startedAt} onChange={(e) => setStartedAt(e.target.value)} />
          )}
          {editing && <Input label={`Budget (${currency})`} type="number" inputMode="decimal" min="0" step="0.01" value={budget} onChange={(e) => setBudget(e.target.value)} />}
          {editing && <Input label="Deadline (optional)" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />}
          {canEditStart && <Input label="Started on" type="date" max={todayLocal()} value={startedAt} onChange={(e) => setStartedAt(e.target.value)} />}
          {canEditFinish && <Input label="Finished on" type="date" max={todayLocal()} value={finishedAt} onChange={(e) => setFinishedAt(e.target.value)} />}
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
        {!editing && <CoverUpload file={cover} frame={coverFrame} onChange={setCover} onFrameChange={setCoverFrame} name={name} />}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-3">
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes 💾' : 'Create cosplay ✨'}</Button>
          <Button variant="ghost" onClick={() => (onCancel ? onCancel() : router.push('/cosplays'))} disabled={saving}>Cancel</Button>
        </div>
      </form>
    </Card>
  )
}
