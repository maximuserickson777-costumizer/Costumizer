'use client'

import Link from 'next/link'
import { useState } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { ConEvent } from '@/lib/domain/types'

export type EventChipsProps = {
  allEvents: ConEvent[]
  assignedIds: string[]
  onAssign: (eventId: string) => Promise<void> | void
  onUnassign: (eventId: string) => Promise<void> | void
}

export function EventChips({ allEvents, assignedIds, onAssign, onUnassign }: EventChipsProps) {
  const [pick, setPick] = useState('')
  const [busy, setBusy] = useState(false)
  const assigned = allEvents.filter((e) => assignedIds.includes(e.id))
  const available = allEvents.filter((e) => !assignedIds.includes(e.id))

  async function add() {
    if (!pick || busy) return
    setBusy(true)
    try { await onAssign(pick); setPick('') } finally { setBusy(false) }
  }

  return (
    <section aria-labelledby="events-heading" className="sticker !transform-none p-5">
      <h2 id="events-heading" className="font-display mb-3 text-2xl">Wearing it at 🎟️</h2>
      {assigned.length === 0 ? (
        <p className="mb-3 rounded-2xl bg-lilac/15 p-3 text-center text-sm text-ink/70">Not planned for any event yet</p>
      ) : (
        <ul className="mb-3 flex flex-wrap gap-2">
          {assigned.map((e) => (
            <li key={e.id} className="inline-flex items-center gap-1 rounded-full bg-lilac/30 py-1 pl-3 pr-1 text-sm font-semibold">
              <span>🎪 {e.name} · {e.start_date}</span>
              <button type="button" onClick={() => onUnassign(e.id)} aria-label={`Remove from ${e.name}`} className="rounded-full p-1 hover:bg-white/60 focus-visible:outline-2 focus-visible:outline-ink">
                <X size={14} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {allEvents.length === 0 ? (
        <p className="text-sm">No events yet — <Link href="/events" className="font-semibold underline">add one on the Events page</Link>.</p>
      ) : available.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Choose an event" value={pick} onChange={(e) => setPick(e.target.value)}
            className="min-w-0 flex-1 basis-48 rounded-2xl border-2 border-ink/15 bg-white px-4 py-2 outline-none focus:border-lilac focus:ring-4 focus:ring-lilac/30"
          >
            <option value="">Pick an event…</option>
            {available.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.start_date})</option>)}
          </select>
          <Button variant="secondary" onClick={add} disabled={!pick || busy}>Add to event</Button>
        </div>
      ) : null}
    </section>
  )
}
