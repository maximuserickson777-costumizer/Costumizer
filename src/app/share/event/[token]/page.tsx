import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CosplayCover } from '@/components/cosplay/CosplayCover'
import { getSharedEvent } from '@/lib/data/sharing'
import { coverUrl } from '@/lib/data/storage'
import { eventCountdownLabel, formatEventDates } from '@/lib/domain/events'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function SharedEventPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const sb = await createClient()
  const data = await getSharedEvent(sb, token)
  if (!data) notFound()

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="font-display text-xl font-bold">Costumizer ✨</Link>
        <Link href="/signup" className="rounded-full bg-candy px-4 py-1.5 font-display text-sm font-semibold text-ink shadow-sm hover:opacity-90">
          Plan your own lineup →
        </Link>
      </div>

      <header className="sticker !transform-none p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            {data.owner_name && <p className="text-xs font-bold uppercase tracking-wide text-ink/60">{data.owner_name}&apos;s Con Lineup</p>}
            <h1 className="font-display text-3xl font-bold">{data.name}</h1>
            <p className="text-ink/70">📅 {formatEventDates(data.start_date, data.end_date)}</p>
            {data.location && <p className="text-ink/70">📍 {data.location}</p>}
          </div>
          <span className="rounded-full bg-butter/70 px-4 py-1.5 font-display text-lg font-semibold">
            {eventCountdownLabel(data.start_date, data.end_date)}
          </span>
        </div>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl font-semibold">Planned Cosplays ({data.cosplays.length})</h2>
        {data.cosplays.length === 0 ? (
          <p className="text-sm text-ink/65">No cosplays announced yet!</p>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.cosplays.map((c, idx) => {
              const pct = c.status === 'completed' ? 100 : c.items_total > 0 ? Math.round((c.items_done / c.items_total) * 100) : 0
              const content = (
                <article className="sticker flex h-full flex-col overflow-hidden" style={c.color ? { borderColor: c.color } : undefined}>
                  <div className="relative aspect-square w-full overflow-hidden">
                    <CosplayCover url={coverUrl(sb, c.cover_image_path)} name={c.character_name} frame={c.cover_frame} />
                    {c.planned_day && (
                      <span className="absolute left-2.5 top-2.5 rounded-full bg-butter/90 px-2.5 py-0.5 text-xs font-bold text-ink">
                        📅 {c.planned_day}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <h3 className="font-display text-lg font-semibold">{c.character_name}</h3>
                    <p className="text-xs text-ink/70">{[c.series, c.variant].filter(Boolean).join(' · ') || 'Cosplay'}</p>
                    <div className="mt-auto">
                      <div className="mb-1 flex justify-between text-xs font-bold">
                        <span>Progress</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-ink/10">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: c.color ?? 'var(--color-candy)' }} />
                      </div>
                    </div>
                  </div>
                </article>
              )
              return (
                <li key={idx}>
                  {c.share_token ? <Link href={`/share/cosplay/${c.share_token}`}>{content}</Link> : content}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </main>
  )
}
