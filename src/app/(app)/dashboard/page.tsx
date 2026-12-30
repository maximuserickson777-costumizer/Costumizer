import Link from 'next/link'
import { EventCard } from '@/components/events/EventCard'
import { CosplayBubble } from '@/components/cosplay/CosplayBubble'
import { ProfileMeasurementsCard } from '@/components/dashboard/ProfileMeasurementsCard'
import { BadgeShelf } from '@/components/fun/BadgeShelf'
import { getRecentActivity } from '@/lib/data/activity'
import { ACTIVITY_EMOJI } from '@/lib/data/activity-helpers'
import { listCosplaySummaries } from '@/lib/data/cosplays'
import { listEvents } from '@/lib/data/events'
import { getProfile } from '@/lib/data/profile'
import { getUserStats } from '@/lib/data/stats'
import { coverUrl } from '@/lib/data/storage'
import { EMPTY_STATS } from '@/lib/domain/gamification'
import { splitEvents } from '@/lib/domain/events'
import { formatMinutes, formatMoney, minutesSpent, spent } from '@/lib/domain/progress'
import { sortCosplays } from '@/lib/domain/sort-filter'
import type { CosplaySummary, Profile } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const FALLBACK_PROFILE: Profile = { id: '', display_name: null, avatar_url: null, currency: 'USD', created_at: null, onboarded: true, default_view: 'cards', celebrations: true }

const LINES = [
  'Every stitch counts — you’re doing amazing!',
  'Glitter-level progress today? Let’s go!',
  'Your future self is going to look incredible.',
  'One small task closer to the big reveal.',
  'The con is coming — and so is your masterpiece!',
  'Hot glue and hope: the crafter’s creed.',
]

const when = (at: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(at)
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(at)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export default async function DashboardPage() {
  const sb = await createClient()
  const [profileR, statsR, cosplaysR, eventsR, activityR] = await Promise.all([
    getProfile(sb).then((v) => ({ v, ok: true }), () => ({ v: { ...FALLBACK_PROFILE }, ok: false })),
    getUserStats(sb).then((v) => ({ v, ok: true }), () => ({ v: EMPTY_STATS, ok: false })),
    listCosplaySummaries(sb).then((v) => ({ ok: true as const, v }), () => ({ ok: false as const, v: [] as CosplaySummary[] })),
    listEvents(sb).then((v) => ({ ok: true as const, v }), () => ({ ok: false as const, v: [] })),
    getRecentActivity(sb, 8).then((v) => ({ ok: true as const, v }), () => ({ ok: false as const, v: [] })),
  ])
  const profile = profileR.v
  const stats = statsR.v
  const cosplays = cosplaysR.v
  const currency = profile.currency || 'USD'
  const line = LINES[new Date().getDate() % LINES.length]

  const inProgress = sortCosplays(cosplays.filter((c) => c.status === 'in_progress' && !c.is_archived), 'deadline', 'asc')
  const completed = cosplays.filter((c) => c.status === 'completed').length
  const totalSpent = cosplays.reduce((s, c) => s + spent(c.items), 0)
  const minutes = cosplays.reduce((s, c) => s + minutesSpent(c.time_logs), 0)
  const upcoming = splitEvents(eventsR.v).upcoming.slice(0, 3)
  const byId = new Map(cosplays.map((c) => [c.id, c]))
  const tiles = [
    { emoji: '🧵', label: 'In progress', value: String(inProgress.length) },
    { emoji: '🏆', label: 'Completed', value: String(completed) },
    { emoji: '💸', label: 'Total spent', value: formatMoney(totalSpent, currency) },
    { emoji: '⏱️', label: 'Hours logged', value: formatMinutes(minutes) },
  ]
  const dbDown = !cosplaysR.ok || !profileR.ok || !statsR.ok

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">Hey {profile.display_name || 'cosplayer'}! ✨</h1>
        <p className="text-ink/70">{line}</p>
      </header>

      {dbDown && (
        <div className="sticker !transform-none p-4 text-center" role="alert">
          🙈 We couldn’t load your data. The database might not be set up yet — check that the migrations have been run, then refresh.
        </div>
      )}

      <ProfileMeasurementsCard
        profile={profile}
        stats={stats}
        cosplayCount={cosplays.length}
        eventCount={eventsR.v.length}
      />

      <section aria-label="Stats" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="sticker !transform-none p-4 text-center">
            <div aria-hidden="true" className="text-3xl">{t.emoji}</div>
            <p className="font-display text-2xl font-semibold">{t.value}</p>
            <p className="text-sm text-ink/70">{t.label}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="next-h" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 id="next-h" className="font-display text-2xl font-semibold">Next up 🎪</h2>
          <Link href="/events" className="text-sm font-semibold underline">All events</Link>
        </div>
        {upcoming.length ? (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.map((e) => (
              <li key={e.id}>
                <EventCard event={e} sb={sb} cosplays={e.cosplay_ids.map((id) => byId.get(id)).filter((c): c is CosplaySummary => !!c)} />
              </li>
            ))}
          </ul>
        ) : !eventsR.ok ? (
          <p className="text-ink/70">Events are unavailable right now. 🙈</p>
        ) : (
          <p className="text-ink/70">No events on the horizon. <Link href="/events" className="font-semibold underline">Plan one!</Link> 🗓️</p>
        )}
      </section>

      <section aria-labelledby="bench-h" className="flex flex-col gap-3">
        <h2 id="bench-h" className="font-display text-2xl font-semibold">On the workbench 🛠️</h2>
        {inProgress.length ? (
          <ul className="flex flex-wrap gap-4">
            {inProgress.map((c) => <li key={c.id}><CosplayBubble cosplay={c} coverUrl={coverUrl(sb, c.cover_image_path)} /></li>)}
          </ul>
        ) : (
          <p className="text-ink/70">Nothing on the bench right now. <Link href="/cosplays/new" className="font-semibold underline">Start a new cosplay</Link> ✨</p>
        )}
      </section>

      <section aria-labelledby="act-h" className="flex flex-col gap-3">
        <h2 id="act-h" className="font-display text-2xl font-semibold">Recent activity 📜</h2>
        {activityR.v.length ? (
          <ul className="sticker !transform-none divide-y divide-ink/10 p-2">
            {activityR.v.map((a, i) => (
              <li key={`${a.kind}-${a.at}-${i}`}>
                <Link href={`/cosplays/${a.cosplayId}`} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-lilac/20">
                  <span aria-hidden="true">{ACTIVITY_EMOJI[a.kind]}</span>
                  <span className="min-w-0 flex-1 truncate">{a.label}</span>
                  <span className="shrink-0 text-xs text-ink/60">{when(a.at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink/70">{activityR.ok ? 'Nothing yet — finish an element or log some time and it’ll show up here! 🌟' : 'Activity unavailable right now.'}</p>
        )}
      </section>

      <section aria-labelledby="badge-h" className="flex flex-col gap-3">
        <h2 id="badge-h" className="font-display text-2xl font-semibold">Badge shelf 🏅</h2>
        <BadgeShelf stats={stats} />
      </section>
    </div>
  )
}
