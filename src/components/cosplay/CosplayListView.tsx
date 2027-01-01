import Link from 'next/link'
import type { SupabaseClient } from '@supabase/supabase-js'
import { coverUrl } from '@/lib/data/storage'
import { deadlineLabel, effectiveDeadline, elapsedLabel, isDeadlineUrgent } from '@/lib/domain/dates'
import { formatMinutes, minutesSpent, spent } from '@/lib/domain/progress'
import type { SortKey } from '@/lib/domain/sort-filter'
import { cardSortMetric } from '@/lib/domain/sort-metric'
import type { CosplayStatus, CosplaySummary } from '@/lib/domain/types'
import { FavouriteButton, STATUS_LABELS } from './CosplayCard'
import { CosplayCover } from './CosplayCover'

const STATUS_STYLES: Record<CosplayStatus, string> = {
  planning: 'bg-butter/60', in_progress: 'bg-sky/60', completed: 'bg-mint/70',
}

export function CosplayListView({
  cosplays,
  sb,
  currency,
  sortKey = 'progress',
  onToggleFavourite,
}: {
  cosplays: CosplaySummary[]
  sb: SupabaseClient
  currency: string
  sortKey?: SortKey
  onToggleFavourite: (c: CosplaySummary) => void
}) {
  const money = (n: number) => {
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(n) }
    catch { return `${n}` }
  }

  return (
    <ul className="sticker !transform-none divide-y divide-ink/10 overflow-hidden">
      {cosplays.map((c) => {
        const metric = cardSortMetric(c, sortKey, currency)
        const effDeadline = effectiveDeadline(c.deadline, c.event_deadlines)
        const dlLabel = deadlineLabel(effDeadline, c.status)
        const urgent = isDeadlineUrgent(effDeadline, c.status)
        const elapsed = elapsedLabel(c.started_at, c.finished_at, c.status)
        const mins = minutesSpent(c.time_logs)
        const spentAmt = spent(c.items)
        const title = [c.character_name, c.variant].filter(Boolean).join(' · ')
        const subtitle = c.series ?? ''

        return (
          <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 transition hover:bg-lilac/10">
            <Link
              href={`/cosplays/${c.id}`}
              aria-label={`Open ${c.character_name}`}
              className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border-2 border-ink/15 transition hover:scale-105"
              style={c.color ? { borderColor: c.color } : undefined}
            >
              <CosplayCover url={coverUrl(sb, c.cover_image_path)} name={c.character_name} frame={c.cover_frame} />
            </Link>
            <div className="min-w-0 flex-1 basis-48">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/cosplays/${c.id}`}
                  className="font-display truncate text-lg font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-ink"
                >
                  {title}
                </Link>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${c.is_archived ? 'bg-ink/10' : STATUS_STYLES[c.status]}`}>
                  {c.is_archived ? '📦 Archived' : STATUS_LABELS[c.status]}
                </span>
              </div>
              {subtitle && <p className="truncate text-xs text-ink/65">{subtitle}</p>}
            </div>

            <div className="hidden flex-wrap items-center gap-2 text-xs font-semibold text-ink/75 md:flex">
              {!metric.showProgressBar && (
                <span className="rounded-full bg-ink/10 px-2.5 py-0.5 tabular-nums">{metric.pct}%</span>
              )}
              {sortKey !== 'time' && mins > 0 && (
                <span className="rounded-full bg-lilac/20 px-2.5 py-0.5 tabular-nums">⏱️ {formatMinutes(mins)}</span>
              )}
              {sortKey !== 'spent' && sortKey !== 'remaining' && spentAmt > 0 && (
                <span className="rounded-full bg-butter/40 px-2.5 py-0.5 tabular-nums">💰 {money(spentAmt)}</span>
              )}
              {elapsed && sortKey !== 'started' && (
                <span className="rounded-full bg-butter/40 px-2.5 py-0.5">🗓️ {elapsed}</span>
              )}
              {dlLabel && sortKey !== 'deadline' && (
                <span className={`rounded-full px-2.5 py-0.5 ${urgent ? 'bg-red-100 text-red-700' : 'bg-sky/30'}`}>
                  📅 {dlLabel}
                </span>
              )}
            </div>

            <div className="ml-auto flex items-center gap-3">
              <div className="text-right">
                <span className={`font-display block text-lg font-bold leading-tight tabular-nums ${metric.urgent ? 'text-red-600' : ''}`}>
                  {metric.value}
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-ink/55">
                  {metric.label}
                </span>
              </div>
              <FavouriteButton cosplay={c} onToggle={onToggleFavourite} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
