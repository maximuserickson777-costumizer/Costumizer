'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Plus, Search, X } from 'lucide-react'
import { DiscoverEvents } from '@/components/events/DiscoverEvents'
import { EventForm } from '@/components/events/EventForm'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import type { EventInput } from '@/lib/data/events'
import type { ConEvent } from '@/lib/domain/types'

export type AssignedEventLink = { event_id: string; planned_day: string | null }

export type EventChipsProps = {
  allEvents: ConEvent[]
  assignedLinks: AssignedEventLink[]
  onAssign: (eventId: string, plannedDay?: string | null) => Promise<void> | void
  onUnassign: (eventId: string) => Promise<void> | void
  onEventCreated?: (event: ConEvent) => Promise<void> | void
}

export function EventChips({ allEvents, assignedLinks, onAssign, onUnassign, onEventCreated }: EventChipsProps) {
  const [pick, setPick] = useState('')
  const [busy, setBusy] = useState(false)
  const [creating, setCreating] = useState(false)
  const [discovering, setDiscovering] = useState(false)
  const [prefill, setPrefill] = useState<Partial<EventInput> | undefined>(undefined)

  const linkById = new Map(assignedLinks.map((l) => [l.event_id, l]))
  const assigned = allEvents.filter((e) => linkById.has(e.id))
  const available = allEvents.filter((e) => !linkById.has(e.id))

  async function add() {
    if (!pick || busy) return
    setBusy(true)
    try { await onAssign(pick, null); setPick('') } finally { setBusy(false) }
  }

  return (
    <section aria-labelledby="events-heading" className="sticker !transform-none p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="events-heading" className="font-display text-2xl">Wearing it at 🎟️</h2>
        <div className="flex flex-wrap gap-1.5">
          <Button variant="ghost" size="sm" onClick={() => setDiscovering(true)}>
            <Search size={14} aria-hidden /> Find con
          </Button>
          <Button variant="secondary" size="sm" onClick={() => { setPrefill(undefined); setCreating(true) }}>
            <Plus size={14} aria-hidden /> New event
          </Button>
        </div>
      </div>

      {assigned.length === 0 ? (
        <p className="mb-3 rounded-2xl bg-lilac/15 p-3 text-center text-sm text-ink/70">Not planned for any event yet</p>
      ) : (
        <ul className="mb-3 flex flex-col gap-2">
          {assigned.map((e) => {
            const link = linkById.get(e.id)
            const isMultiDay = !!e.end_date && e.end_date > e.start_date
            return (
              <li key={e.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-lilac/25 px-3 py-2 text-sm font-semibold">
                <Link href={`/events/${e.id}`} className="hover:underline">
                  🎪 {e.name} · {e.start_date}{isMultiDay ? ` – ${e.end_date}` : ''}
                </Link>
                {isMultiDay && (
                  <label className="ml-auto flex items-center gap-1.5 text-xs font-semibold text-ink/75">
                    Wear day
                    <input
                      type="date"
                      value={link?.planned_day ?? ''}
                      min={e.start_date}
                      max={e.end_date ?? e.start_date}
                      onChange={(ev) => void onAssign(e.id, ev.target.value || null)}
                      className="rounded-xl border border-ink/20 bg-white px-2 py-0.5 text-xs font-normal"
                    />
                  </label>
                )}
                <button
                  type="button"
                  onClick={() => onUnassign(e.id)}
                  aria-label={`Remove from ${e.name}`}
                  className={`${isMultiDay ? '' : 'ml-auto'} rounded-full p-1 hover:bg-white/60 focus-visible:outline-2 focus-visible:outline-ink`}
                >
                  <X size={14} aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {available.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Choose an event" value={pick} onChange={(e) => setPick(e.target.value)}
            className="min-w-0 flex-1 basis-48 rounded-2xl border-2 border-ink/15 bg-white px-4 py-2 outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
          >
            <option value="">Pick an existing event…</option>
            {available.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.start_date})</option>)}
          </select>
          <Button variant="secondary" onClick={add} disabled={!pick || busy}>Add to event</Button>
        </div>
      )}

      <Modal open={discovering} onClose={() => setDiscovering(false)} title="Find Conventions 🎪" size="lg">
        <DiscoverEvents
          onSelect={(chosen) => {
            setDiscovering(false)
            setPrefill(chosen)
            setCreating(true)
          }}
        />
      </Modal>

      <Modal open={creating} onClose={() => { setCreating(false); setPrefill(undefined) }} title="New event 🎪">
        <EventForm
          key={prefill?.name ?? 'blank'}
          prefill={prefill}
          onCancel={() => { setCreating(false); setPrefill(undefined) }}
          onSaved={async (saved) => {
            setCreating(false)
            setPrefill(undefined)
            if (onEventCreated) await onEventCreated(saved)
            else await onAssign(saved.id, null)
          }}
        />
      </Modal>
    </section>
  )
}
