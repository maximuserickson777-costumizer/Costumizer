'use client'

import { useMemo, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { createEvent, updateEvent, type EventInput } from '@/lib/data/events'
import { formatConLocation, resolveConventionDates, searchConDirectory, type DirectoryConvention } from '@/lib/domain/con-directory'
import type { ConEvent } from '@/lib/domain/types'
import { safeHref } from '@/lib/safe-href'
import { createClient } from '@/lib/supabase/client'

const area = 'rounded-2xl border-2 border-ink/15 bg-white px-4 py-2.5 outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30'

export function EventForm({
  event,
  prefill,
  onSaved,
  onCancel,
}: {
  event?: ConEvent
  prefill?: Partial<EventInput>
  onSaved: (e: ConEvent) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(event?.name ?? prefill?.name ?? '')
  const [location, setLocation] = useState(event?.location ?? prefill?.location ?? '')
  const [start, setStart] = useState(event?.start_date ?? prefill?.start_date ?? '')
  const [end, setEnd] = useState(event?.end_date ?? prefill?.end_date ?? '')
  const [url, setUrl] = useState(event?.url ?? prefill?.url ?? '')
  const [notes, setNotes] = useState(event?.notes ?? prefill?.notes ?? '')
  const [autofilledFrom, setAutofilledFrom] = useState<string | null>(prefill?.location ? (prefill.name ?? 'selected convention') : null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Live 2027 convention autofill suggestions as the user types a name manually
  const suggestions = useMemo(() => {
    if (event || autofilledFrom) return []
    const q = name.trim()
    if (q.length < 2) return []
    return searchConDirectory(q).slice(0, 4)
  }, [event, autofilledFrom, name])

  function applySuggestion(con: DirectoryConvention) {
    const dates = resolveConventionDates(con)
    setName(con.name)
    setLocation(formatConLocation(con))
    setStart(dates.start_date)
    setEnd(dates.end_date)
    setUrl(con.url)
    setAutofilledFrom(con.name)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError('Give your event a name 🎪')
    if (!start) return setError('Pick a start date 📅')
    if (end && end < start) return setError('The end date can’t be before the start date ⏳')
    const cleanUrl = url.trim() ? safeHref(url) : null
    if (url.trim() && !cleanUrl) return setError('That website link needs to start with http:// or https:// 🔗')
    const input: EventInput = {
      name: name.trim(), location: location.trim() || null, start_date: start,
      end_date: end || null, url: cleanUrl, notes: notes.trim() || null,
    }
    setSaving(true); setError(null)
    try {
      const sb = createClient()
      const saved = event ? await updateEvent(sb, event.id, input) : await createEvent(sb, input)
      onSaved(saved)
    } catch {
      setError('Couldn’t save the event. Check your connection (and that the database is set up), then try again 🙈')
    } finally { setSaving(false) }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1.5">
        <Input
          label="Event name"
          value={name}
          onChange={(e) => { setName(e.target.value); if (autofilledFrom) setAutofilledFrom(null) }}
          maxLength={120}
          required
          placeholder="Anime Expo 2027, FAN EXPO Dallas…"
        />
        {suggestions.length > 0 && (
          <div className="flex flex-col gap-1 rounded-2xl border border-lilac/40 bg-lilac/15 p-2">
            <span className="inline-flex items-center gap-1 px-1 text-[11px] font-bold text-ink/70">
              <Sparkles size={12} aria-hidden /> Autofill 2027 dates &amp; location:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((con) => (
                <button
                  key={con.id}
                  type="button"
                  onClick={() => applySuggestion(con)}
                  className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold shadow-xs transition hover:bg-candy/30"
                >
                  {con.name} · {con.location}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <Input
          label="Location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          maxLength={160}
          placeholder="Convention center, city, state"
        />
        {autofilledFrom && location && (
          <p className="text-xs font-semibold text-emerald-700">
            ✓ Autofilled from {autofilledFrom} — edit freely if needed
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Starts" type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
        <Input label="Ends (optional)" type="date" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} />
      </div>
      <Input label="Website (optional)" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
      <div className="flex flex-col gap-1">
        <label htmlFor="event-notes" className="text-sm font-semibold">Notes</label>
        <textarea id="event-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={area} />
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-3">
        <Button type="submit" disabled={saving}>{saving ? 'Saving…' : event ? 'Save changes 💾' : 'Add event 🎪'}</Button>
        <Button variant="ghost" onClick={onCancel} disabled={saving}>Cancel</Button>
      </div>
    </form>
  )
}
