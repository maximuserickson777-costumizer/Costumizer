'use client'
/* eslint-disable @next/next/no-img-element */

import { useEffect, useId, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { ImagePlus, Star, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { isMissingSchemaError } from '@/lib/data/errors'
import { addPhotoshootPhoto, createPhotoshoot, updatePhotoshoot, type PhotoshootInput } from '@/lib/data/photoshoots'
import { effectivePhotoshootStatus, MAX_SHOOT_PHOTOS } from '@/lib/domain/photoshoots'
import { todayLocal } from '@/lib/domain/progress'
import type { CosplaySummary, Photoshoot, PhotoshootStatus } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/client'

export type PhotoshootFormProps = {
  cosplays: Pick<CosplaySummary, 'id' | 'character_name' | 'series'>[]
  initial?: Photoshoot
  defaultCosplayId?: string | null
  onSaved: (shoot: Photoshoot) => void
  onCancel: () => void
}

export function PhotoshootForm({ cosplays, initial, defaultCosplayId, onSaved, onCancel }: PhotoshootFormProps) {
  const fileInputId = useId()
  const [title, setTitle] = useState(initial?.title ?? '')
  const [status, setStatus] = useState<PhotoshootStatus>(() =>
    initial ? effectivePhotoshootStatus(initial) : 'planned',
  )
  const [cosplayId, setCosplayId] = useState(initial?.cosplay_id ?? defaultCosplayId ?? '')
  const [shootDate, setShootDate] = useState(initial?.shoot_date ?? '')
  const [location, setLocation] = useState(initial?.location ?? '')
  const [photographer, setPhotographer] = useState(initial?.photographer ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const previews = useMemo(
    () => files.map((f) => ({ file: f, url: URL.createObjectURL(f) })),
    [files],
  )
  useEffect(() => {
    return () => { previews.forEach((p) => URL.revokeObjectURL(p.url)) }
  }, [previews])

  function handleDateChange(val: string) {
    setShootDate(val)
    if (!initial && val) {
      setStatus(val > todayLocal() ? 'planned' : 'completed')
    }
  }

  function handlePickFiles(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (picked.length === 0) return
    setFiles((prev) => [...prev, ...picked].slice(0, MAX_SHOOT_PHOTOS))
  }

  function makeCover(index: number) {
    setFiles((prev) => {
      if (index <= 0 || index >= prev.length) return prev
      const chosen = prev[index]
      return [chosen, ...prev.filter((_, i) => i !== index)]
    })
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) { setError('Give this photoshoot a name 📸'); return }
    setSaving(true)
    setError(null)
    const input: PhotoshootInput = {
      title: title.trim(),
      status,
      cosplay_id: cosplayId || null,
      shoot_date: shootDate || null,
      location: location.trim() || null,
      photographer: photographer.trim() || null,
      notes: notes.trim() || null,
    }
    try {
      const sb = createClient()
      const saved = initial
        ? await updatePhotoshoot(sb, initial.id, input)
        : await createPhotoshoot(sb, input)

      if (!initial && files.length > 0) {
        for (let i = 0; i < files.length; i++) {
          await addPhotoshootPhoto(sb, saved.id, files[i], i, i).catch(() => undefined)
        }
      }
      onSaved(saved)
    } catch (err) {
      setError(
        isMissingSchemaError(err)
          ? 'Run migration 0012_photoshoots.sql in the Supabase SQL Editor to enable photoshoots 🛠️'
          : "Couldn't save that photoshoot — try again 🙈",
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="inline-flex w-fit overflow-hidden rounded-full border-2 border-ink/15 bg-white text-xs font-semibold" role="group" aria-label="Photoshoot status">
        <button
          type="button"
          aria-pressed={status === 'planned'}
          onClick={() => setStatus('planned')}
          className={`px-3.5 py-1.5 transition ${status === 'planned' ? 'bg-butter text-ink' : 'hover:bg-lilac/20'}`}
        >
          🗓️ Planned (upcoming)
        </button>
        <button
          type="button"
          aria-pressed={status === 'completed'}
          onClick={() => setStatus('completed')}
          className={`px-3.5 py-1.5 transition ${status === 'completed' ? 'bg-mint text-ink' : 'hover:bg-lilac/20'}`}
        >
          📸 Completed
        </button>
      </div>

      <Input
        label="Photoshoot name"
        required
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Sakura Park Golden Hour"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="shoot-cosplay" className="text-sm font-semibold">Character / Cosplay</label>
          <select
            id="shoot-cosplay"
            value={cosplayId}
            onChange={(e) => setCosplayId(e.target.value)}
            className="rounded-2xl border-2 border-ink/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
          >
            <option value="">None / General</option>
            {cosplays.map((c) => (
              <option key={c.id} value={c.id}>
                {c.character_name}{c.series ? ` (${c.series})` : ''}
              </option>
            ))}
          </select>
        </div>
        <Input label="Date" type="date" value={shootDate} onChange={(e) => handleDateChange(e.target.value)} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Botanical Gardens, Studio…" />
        <Input label="Photographer" value={photographer} onChange={(e) => setPhotographer(e.target.value)} placeholder="@photographer" />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="shoot-notes" className="text-sm font-semibold">Notes (optional)</label>
        <textarea
          id="shoot-notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Pose ideas, lighting, props to bring…"
          className="rounded-2xl border-2 border-ink/15 bg-white px-3 py-2 text-sm outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
        />
      </div>

      {!initial && (
        <div className="flex flex-col gap-2 rounded-2xl bg-lilac/15 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold">Photos ({files.length}/{MAX_SHOOT_PHOTOS})</p>
              <p className="text-xs text-ink/70">First photo is your cover photo (you can resize &amp; reorder after saving).</p>
            </div>
            <label
              htmlFor={fileInputId}
              className={`font-display inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                files.length >= MAX_SHOOT_PHOTOS
                  ? 'pointer-events-none bg-ink/10 text-ink/45'
                  : 'bg-candy/45 hover:bg-candy/70'
              }`}
            >
              <ImagePlus size={14} aria-hidden /> Add photo
            </label>
            <input
              id={fileInputId}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              disabled={files.length >= MAX_SHOOT_PHOTOS}
              onChange={handlePickFiles}
              className="sr-only"
            />
          </div>
          {previews.length > 0 && (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {previews.map((p, idx) => (
                <li key={p.url} className={`relative aspect-square overflow-hidden rounded-xl border-2 ${idx === 0 ? 'border-candy' : 'border-ink/10'}`}>
                  <img src={p.url} alt="" className="h-full w-full object-cover" />
                  {idx === 0 ? (
                    <span className="absolute bottom-1 left-1 rounded-full bg-candy px-1.5 py-0.5 text-[10px] font-bold text-ink">
                      ★ Cover
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => makeCover(idx)}
                      title="Make cover photo"
                      className="absolute bottom-1 left-1 rounded-full bg-white/90 p-1 text-ink shadow hover:bg-butter"
                    >
                      <Star size={11} aria-hidden />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeFile(idx)}
                    aria-label="Remove photo"
                    className="absolute right-1 top-1 rounded-full bg-white/90 p-0.5 text-red-600 shadow hover:bg-red-100"
                  >
                    <X size={12} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-3">
        <Button type="submit" disabled={saving}>{saving ? 'Saving…' : initial ? 'Save changes 💾' : 'Add photoshoot 📸'}</Button>
        <Button variant="ghost" onClick={onCancel} disabled={saving}>Cancel</Button>
      </div>
    </form>
  )
}
