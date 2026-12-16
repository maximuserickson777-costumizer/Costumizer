'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pencil, Trash2, X } from 'lucide-react'
import { CosplayCard } from '@/components/cosplay/CosplayCard'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { listCosplaySummaries, updateCosplay } from '@/lib/data/cosplays'
import { assignCosplay, deleteEvent, getEvent, listEventLinks, unassignCosplay } from '@/lib/data/events'
import { getProfile } from '@/lib/data/profile'
import { coverUrl } from '@/lib/data/storage'
import { eventCountdownLabel, eventReadiness, formatEventDates } from '@/lib/domain/events'
import type { ConEvent, CosplaySummary } from '@/lib/domain/types'
import { safeHref } from '@/lib/safe-href'
import { createClient } from '@/lib/supabase/client'
import { AssignCosplays } from './AssignCosplays'
import { EventForm } from './EventForm'

type State = { status: 'loading' } | { status: 'error' } | { status: 'missing' } | { status: 'ok' }

export function EventDetail({ id }: { id: string }) {
  const sb = useMemo(() => createClient(), [])
  const router = useRouter()
  const { toast } = useToast()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [event, setEvent] = useState<ConEvent | null>(null)
  const [cosplays, setCosplays] = useState<CosplaySummary[]>([])
  const [planned, setPlanned] = useState<Record<string, string | null>>({})
  const [currency, setCurrency] = useState('USD')
  const [editing, setEditing] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const ev = await getEvent(sb, id)
        if (cancelled) return
        if (!ev) return setState({ status: 'missing' })
        const [all, links, profile] = await Promise.all([listCosplaySummaries(sb), listEventLinks(sb, id), getProfile(sb)])
        if (cancelled) return
        setEvent(ev); setCosplays(all); setCurrency(profile.currency)
        setPlanned(Object.fromEntries(links.map((l) => [l.cosplay_id, l.planned_day])))
        setState({ status: 'ok' })
      } catch {
        if (!cancelled) setState({ status: 'error' })
      }
    })()
    return () => { cancelled = true }
  }, [sb, id])

  const assignedIds = Object.keys(planned)
  const assigned = cosplays.filter((c) => assignedIds.includes(c.id))

  const assign = useCallback(async (cosplayId: string) => {
    try {
      await assignCosplay(sb, id, cosplayId)
      setPlanned((p) => ({ ...p, [cosplayId]: null }))
    } catch { toast({ title: "Couldn't assign that cosplay", emoji: '🙈' }) }
  }, [sb, id, toast])

  const unassign = useCallback(async (cosplayId: string) => {
    try {
      await unassignCosplay(sb, id, cosplayId)
      setPlanned((p) => { const n = { ...p }; delete n[cosplayId]; return n })
    } catch { toast({ title: "Couldn't remove that cosplay", emoji: '🙈' }) }
  }, [sb, id, toast])

  async function setDay(cosplayId: string, day: string) {
    const prev = planned[cosplayId] ?? null
    setPlanned((p) => ({ ...p, [cosplayId]: day || null }))
    try { await assignCosplay(sb, id, cosplayId, day || null) }
    catch { setPlanned((p) => ({ ...p, [cosplayId]: prev })); toast({ title: "Couldn't save that day", emoji: '🙈' }) }
  }

  async function toggleFavourite(c: CosplaySummary) {
    const next = !c.is_favourite
    const apply = (v: boolean) => setCosplays((prev) => prev.map((x) => (x.id === c.id ? { ...x, is_favourite: v } : x)))
    apply(next)
    try { await updateCosplay(sb, c.id, { is_favourite: next }) } catch { apply(!next); toast({ title: "Couldn't update that favourite", emoji: '🙈' }) }
  }

  async function remove() {
    setDeleting(true)
    try { await deleteEvent(sb, id); toast({ title: 'Event deleted', emoji: '🗑️' }); router.push('/events') }
    catch { toast({ title: "Couldn't delete the event", emoji: '🙈' }); setDeleting(false) }
  }

  if (state.status === 'loading') return <p className="text-ink/60" role="status">Loading event…</p>
  if (state.status !== 'ok' || !event) {
    const missing = state.status === 'missing'
    return (
      <div className="sticker !transform-none mx-auto max-w-lg p-6 text-center">
        <p className="mb-2 text-4xl" aria-hidden="true">{missing ? '🔍' : '🙈'}</p>
        <h1 className="font-display mb-2 text-2xl">{missing ? 'We couldn’t find that event' : 'We couldn’t load this event'}</h1>
        {!missing && <p className="mb-4 text-ink/70">Something went wrong talking to the database. If this is a brand-new project, make sure the migrations have been run.</p>}
        <Link href="/events" className="font-semibold underline">← Back to events</Link>
      </div>
    )
  }

  const { ready, total } = eventReadiness(assigned)
  return (
    <div className="flex flex-col gap-6">
      <Link href="/events" className="text-sm font-semibold underline">← All events</Link>
      <header className="sticker !transform-none flex flex-col gap-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display break-words text-3xl font-semibold">{event.name}</h1>
            <p className="text-ink/70">📅 {formatEventDates(event.start_date, event.end_date)}</p>
            {event.location && <p className="text-ink/70">📍 {event.location}</p>}
            {safeHref(event.url) && <a href={safeHref(event.url)!} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold underline">🔗 Event website</a>}
          </div>
          <span className="rounded-full bg-butter/70 px-4 py-1.5 font-display text-lg font-semibold">{eventCountdownLabel(event.start_date, event.end_date)}</span>
        </div>
        {event.notes && <p className="whitespace-pre-wrap text-sm">{event.notes}</p>}
        <p className="font-semibold">{total === 0 ? 'No cosplays planned yet 🧵' : `${ready} of ${total} ready${ready === total ? ' ✅' : ''}`}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => setEditing(true)}><Pencil size={16} aria-hidden="true" /> Edit</Button>
          <Button variant="danger" size="sm" onClick={() => setConfirming(true)}><Trash2 size={16} aria-hidden="true" /> Delete</Button>
        </div>
      </header>

      <section aria-labelledby="planned-h" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="planned-h" className="font-display text-xl font-semibold">Planned cosplays</h2>
          <Button size="sm" onClick={() => setAssigning(true)}>Assign cosplays</Button>
        </div>
        {assigned.length === 0 ? (
          <div className="sticker !transform-none flex flex-col items-center gap-3 p-8 text-center">
            <div aria-hidden="true" className="text-5xl">👗✨</div>
            <p className="font-display text-xl">Who are you wearing to this one?</p>
            <Button onClick={() => setAssigning(true)}>Assign cosplays</Button>
          </div>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {assigned.map((c) => (
              <li key={c.id} className="flex flex-col gap-2">
                <CosplayCard cosplay={c} coverUrl={coverUrl(sb, c.cover_image_path)} onToggleFavourite={toggleFavourite} currency={currency} />
                <div className="flex items-center gap-2">
                  <label className="flex flex-1 items-center gap-2 text-sm font-semibold">
                    Day
                    <input
                      type="date" value={planned[c.id] ?? ''} min={event.start_date} max={event.end_date ?? event.start_date}
                      onChange={(e) => setDay(c.id, e.target.value)}
                      className="min-w-0 flex-1 rounded-xl border-2 border-ink/15 bg-white px-2 py-1 font-normal"
                    />
                  </label>
                  <Button variant="ghost" size="sm" onClick={() => unassign(c.id)} aria-label={`Remove ${c.character_name} from this event`}>
                    <X size={16} aria-hidden="true" /> Remove
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AssignCosplays open={assigning} onClose={() => setAssigning(false)} cosplays={cosplays} assignedIds={assignedIds} onAssign={assign} onUnassign={unassign} />
      <Modal open={editing} onClose={() => setEditing(false)} title="Edit event ✏️">
        <EventForm event={event} onCancel={() => setEditing(false)} onSaved={(e) => { setEvent(e); setEditing(false); toast({ title: 'Event updated', emoji: '💾' }) }} />
      </Modal>
      <Modal open={confirming} onClose={() => setConfirming(false)} title="Delete this event?">
        <p className="mb-4 text-sm">The event goes away, but your cosplays stay safe in your list. 🛟</p>
        <div className="flex gap-3">
          <Button variant="danger" onClick={remove} disabled={deleting}>{deleting ? 'Deleting…' : 'Delete event'}</Button>
          <Button variant="ghost" onClick={() => setConfirming(false)} disabled={deleting}>Keep it</Button>
        </div>
      </Modal>
    </div>
  )
}
