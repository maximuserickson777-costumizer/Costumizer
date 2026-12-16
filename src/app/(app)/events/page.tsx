'use client'

import { useEffect, useMemo, useState } from 'react'
import { EventCard } from '@/components/events/EventCard'
import { EventForm } from '@/components/events/EventForm'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { listCosplaySummaries } from '@/lib/data/cosplays'
import { listEvents, type EventWithCosplays } from '@/lib/data/events'
import { splitEvents } from '@/lib/domain/events'
import type { CosplaySummary } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/client'

export default function EventsPage() {
  const sb = useMemo(() => createClient(), [])
  const { toast } = useToast()
  const [events, setEvents] = useState<EventWithCosplays[] | null>(null)
  const [cosplays, setCosplays] = useState<CosplaySummary[]>([])
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  async function load() {
    try {
      const [evs, cs] = await Promise.all([listEvents(sb), listCosplaySummaries(sb).catch(() => [] as CosplaySummary[])])
      setEvents(evs); setCosplays(cs); setError(null)
    } catch {
      setError("We couldn't load your events. The database might not be set up yet — check that the migrations have been run, then refresh. 🎪")
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sb])

  const { upcoming, past } = useMemo(() => splitEvents(events ?? []), [events])
  const byId = useMemo(() => new Map(cosplays.map((c) => [c.id, c])), [cosplays])
  const cosplaysFor = (e: EventWithCosplays) => e.cosplay_ids.map((id) => byId.get(id)).filter((c): c is CosplaySummary => !!c)

  const grid = (list: EventWithCosplays[], isPast: boolean) => (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((e) => <li key={e.id}><EventCard event={e} cosplays={cosplaysFor(e)} sb={sb} past={isPast} /></li>)}
    </ul>
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold">Events 🎪</h1>
        <Button onClick={() => setAdding(true)}>Add event</Button>
      </div>
      {error ? (
        <div className="sticker !transform-none p-6 text-center" role="alert"><p className="mb-1 text-4xl" aria-hidden="true">🙈</p><p>{error}</p></div>
      ) : events === null ? (
        <p className="text-ink/60" role="status">Loading events…</p>
      ) : events.length === 0 ? (
        <div className="sticker !transform-none flex flex-col items-center gap-3 p-10 text-center">
          <div aria-hidden="true" className="text-6xl">🎪✨</div>
          <p className="font-display text-2xl">No events yet — where are you headed next?</p>
          <Button onClick={() => setAdding(true)}>Add your first event</Button>
        </div>
      ) : (
        <>
          <section aria-labelledby="upcoming-h" className="flex flex-col gap-3">
            <h2 id="upcoming-h" className="font-display text-xl font-semibold">Upcoming</h2>
            {upcoming.length ? grid(upcoming, false) : <p className="text-ink/60">Nothing coming up — time to plan something! 🗓️</p>}
          </section>
          {past.length > 0 && (
            <section aria-labelledby="past-h" className="flex flex-col gap-3">
              <h2 id="past-h" className="font-display text-xl font-semibold">Past</h2>
              {grid(past, true)}
            </section>
          )}
        </>
      )}
      <Modal open={adding} onClose={() => setAdding(false)} title="New event 🎪">
        <EventForm
          onCancel={() => setAdding(false)}
          onSaved={() => { setAdding(false); toast({ title: 'Event added!', emoji: '🎉' }); void load() }}
        />
      </Modal>
    </div>
  )
}
