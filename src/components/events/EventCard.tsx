import Link from 'next/link'
import type { SupabaseClient } from '@supabase/supabase-js'
import { CosplayCover } from '@/components/cosplay/CosplayCover'
import { eventCountdownLabel, eventReadiness, formatEventDates } from '@/lib/domain/events'
import { coverUrl } from '@/lib/data/storage'
import type { ConEvent, CosplaySummary } from '@/lib/domain/types'

export function EventCard({ event, cosplays, sb, past = false }: { event: ConEvent; cosplays: CosplaySummary[]; sb: SupabaseClient; past?: boolean }) {
  const { ready, total } = eventReadiness(cosplays)
  const countdown = eventCountdownLabel(event.start_date, event.end_date)
  const allReady = total > 0 && ready === total
  return (
    <article className={`sticker relative flex h-full flex-col gap-3 p-4 ${past ? 'opacity-75' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display truncate text-xl font-semibold">
            <Link href={`/events/${event.id}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-2 focus-visible:outline-ink">
              {event.name}
            </Link>
          </h3>
          <p className="text-sm text-ink/70">📅 {formatEventDates(event.start_date, event.end_date)}</p>
          {event.location && <p className="truncate text-sm text-ink/70">📍 {event.location}</p>}
        </div>
        <span className="shrink-0 rounded-full bg-butter/70 px-3 py-1 text-xs font-bold">{countdown}</span>
      </div>
      <div className="mt-auto flex items-center justify-between gap-3">
        {total === 0 ? (
          <p className="text-sm text-ink/60">No cosplays planned yet 🧵</p>
        ) : (
          <>
            <ul className="flex -space-x-2" aria-label="Assigned cosplays">
              {cosplays.slice(0, 5).map((c) => (
                <li key={c.id} title={c.character_name} className="relative h-10 w-10 overflow-hidden rounded-full border-2 border-white bg-white shadow">
                  <CosplayCover url={coverUrl(sb, c.cover_image_path)} name={c.character_name} frame={c.cover_frame} className="!text-base" />
                </li>
              ))}
              {total > 5 && <li className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-lilac/30 text-xs font-bold shadow">+{total - 5}</li>}
            </ul>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${allReady ? 'bg-mint/70' : 'bg-sky/40'}`}>
              {allReady ? '✅ ' : ''}{ready} of {total} ready
            </span>
          </>
        )}
      </div>
    </article>
  )
}
