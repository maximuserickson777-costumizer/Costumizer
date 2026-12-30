'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { createCosplay, updateCosplay } from '@/lib/data/cosplays'
import { createItem } from '@/lib/data/items'
import type { Cosplay, ImageFrame } from '@/lib/domain/types'
import { validateLifecycleDates } from '@/lib/data/cosplay-helpers'
import { DEFAULT_FRAME } from '@/lib/domain/image-frame'
import { todayLocal } from '@/lib/domain/progress'
import { COSPLAY_TEMPLATES } from '@/lib/domain/templates'
import { uploadCover } from '@/lib/data/storage'
import { createClient } from '@/lib/supabase/client'
import { CoverUpload } from './CoverUpload'

export const ACCENT_COLORS = ['#ff8fc7', '#b8a4ff', '#8fe3c8', '#8fd3ff', '#ffe08f', '#ffb38f']

export type CosplayFormProps = {
  currency: string
  /** Edit mode: prefill from this cosplay, save in place, and allow editing start/finish dates. */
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
  const [budget, setBudget] = useState(cosplay?.budget != null ? String(cosplay.budget) : '')
  const [deadline, setDeadline] = useState(cosplay?.deadline ?? '')
  const [startedAt, setStartedAt] = useState(cosplay?.started_at ?? '')
  const [finishedAt, setFinishedAt] = useState(cosplay?.finished_at ?? '')
  const [color, setColor] = useState(cosplay?.color ?? ACCENT_COLORS[0])
  const [notes, setNotes] = useState(cosplay?.notes ?? '')
  const [cover, setCover] = useState<File | null>(null)
  const [coverFrame, setCoverFrame] = useState<ImageFrame>({ ...DEFAULT_FRAME })
  const [templateId, setTemplateId] = useState<string>('blank')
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
      const input = {
        character_name: name.trim(),
        series: series.trim() || null,
        variant: variant.trim() || null,
        notes: notes.trim() || null,
        budget: budgetNum,
        deadline: deadline || null,
        color,
      }
      if (cosplay) {
        const dateProblem = validateLifecycleDates(cosplay.status, startedAt, finishedAt)
        if (dateProblem) throw new Error(dateProblem)
        const saved = await updateCosplay(sb, cosplay.id, { ...input, started_at: startedAt || null, finished_at: finishedAt || null })
        toast({ title: 'Saved!', emoji: '💾' })
        onSaved?.(saved)
        setSaving(false)
        return
      }
      const created = await createCosplay(sb, input)
      const chosenTemplate = COSPLAY_TEMPLATES.find((t) => t.id === templateId)
      if (chosenTemplate && chosenTemplate.items.length > 0) {
        await Promise.all(
          chosenTemplate.items.map((tpl, idx) =>
            createItem(sb, {
              cosplay_id: created.id,
              name: tpl.name,
              category: tpl.category,
              mode: tpl.mode,
              quantity: 1,
              price: null,
              url: null,
              store: null,
              image_url: null,
              notes: null,
              position: idx,
            }).catch(() => undefined),
          ),
        )
      }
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
        <Input label="Character name" required value={name} onChange={(e) => setName(e.target.value)} error={nameError} placeholder="Sailor Moon" />
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="Series" value={series} onChange={(e) => setSeries(e.target.value)} placeholder="Sailor Moon" />
          <Input label="Variant" value={variant} onChange={(e) => setVariant(e.target.value)} placeholder="Super S, casual, …" />
          {editing && <Input label={`Budget (${currency})`} type="number" inputMode="decimal" min="0" step="0.01" value={budget} onChange={(e) => setBudget(e.target.value)} />}
          {editing && <Input label="Deadline (optional)" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />}
          {editing && <Input label="Started on" type="date" max={todayLocal()} value={startedAt} onChange={(e) => setStartedAt(e.target.value)} />}
          {editing && <Input label="Finished on" type="date" max={todayLocal()} value={finishedAt} onChange={(e) => setFinishedAt(e.target.value)} />}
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
        {!editing && (
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">Starter template (optional)</legend>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {COSPLAY_TEMPLATES.map((tpl) => {
                const active = templateId === tpl.id
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTemplateId(tpl.id)}
                    className={`flex flex-col gap-1 rounded-2xl border-2 p-3 text-left transition ${
                      active
                        ? 'border-candy bg-candy/15 shadow-sm'
                        : 'border-ink/10 bg-white/70 hover:border-lilac'
                    }`}
                  >
                    <span className="font-display text-sm font-semibold">{tpl.emoji} {tpl.name}</span>
                    <span className="text-xs text-ink/70">{tpl.description}</span>
                    {tpl.items.length > 0 && (
                      <span className="mt-1 text-[11px] font-semibold text-ink/60">
                        Pre-fills {tpl.items.length} elements
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </fieldset>
        )}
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
