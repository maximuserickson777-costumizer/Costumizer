import Link from 'next/link'
import { crunchPace, deadlineLabel, effectiveDeadline, elapsedLabel, isDeadlineUrgent } from '@/lib/domain/dates'
import { formatMinutes, minutesSpent, spent } from '@/lib/domain/progress'
import type { SortKey } from '@/lib/domain/sort-filter'
import { cardSortMetric } from '@/lib/domain/sort-metric'
import type { CosplaySummary, CosplayStatus } from '@/lib/domain/types'
import { CosplayCover } from './CosplayCover'

export const STATUS_LABELS: Record<CosplayStatus, string> = { planning: 'Idea 💡', in_progress: 'In progress', completed: 'Completed' }
const STATUS_STYLES: Record<CosplayStatus, string> = {
  planning: 'bg-butter/60', in_progress: 'bg-sky/60', completed: 'bg-mint/70',
}

export type CosplayItemProps = {
  cosplay: CosplaySummary
  coverUrl: string | null
  onToggleFavourite: (c: CosplaySummary) => void
}

export function FavouriteButton({ cosplay, onToggle, className = '' }: { cosplay: CosplaySummary; onToggle: (c: CosplaySummary) => void; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={cosplay.is_favourite}
      aria-label={`${cosplay.is_favourite ? 'Unfavourite' : 'Favourite'} ${cosplay.character_name}`}
      onClick={() => onToggle(cosplay)}
      className={`z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-lg text-amber-500 shadow transition hover:scale-110 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${className}`}
    >
      <span aria-hidden="true">{cosplay.is_favourite ? '⭐' : '☆'}</span>
    </button>
  )
}

export function CosplayCard({
  cosplay,
  coverUrl,
  onToggleFavourite,
  currency,
  sortKey = 'progress',
}: CosplayItemProps & { currency: string; sortKey?: SortKey }) {
  const metric = cardSortMetric(cosplay, sortKey, currency)
  const minutes = minutesSpent(cosplay.time_logs)
  const effDeadline = effectiveDeadline(cosplay.deadline, cosplay.event_deadlines)
  const dlLabel = deadlineLabel(effDeadline, cosplay.status)
  const urgent = isDeadlineUrgent(effDeadline, cosplay.status)
  const elapsed = elapsedLabel(cosplay.started_at, cosplay.finished_at, cosplay.status)
  const remainingItems = cosplay.items.filter((i) => i.status !== 'done').length
  const pace = crunchPace(remainingItems, effDeadline, cosplay.status)
  const spentAmt = spent(cosplay.items)
  const money = (n: number) => { try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(n) } catch { return `${n}` } }
  const accent = cosplay.color ?? undefined

  return (
    <article className="sticker relative flex flex-col overflow-hidden" style={accent ? { borderColor: accent } : undefined}>
      <div className="relative aspect-square w-full overflow-hidden">
        <CosplayCover url={coverUrl} name={cosplay.character_name} frame={cosplay.cover_frame} />
        <span className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${STATUS_STYLES[cosplay.status]}`}>
          {cosplay.is_archived ? '📦 Archived' : STATUS_LABELS[cosplay.status]}
        </span>
        <FavouriteButton cosplay={cosplay} onToggle={onToggleFavourite} className="absolute right-2.5 top-2.5" />
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        <div className="min-w-0">
          <h3 className="font-display truncate text-lg font-semibold">
            <Link href={`/cosplays/${cosplay.id}`} className="after:absolute after:inset-0 after:z-0 after:content-[''] focus-visible:outline-2 focus-visible:outline-ink">
              {[cosplay.character_name, cosplay.variant].filter(Boolean).join(' · ')}
            </Link>
          </h3>
          <p className="truncate text-xs text-ink/70">
            {cosplay.series || 'No series yet'}
          </p>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-2">
            <span className={`font-display truncate text-2xl font-bold leading-tight tabular-nums ${metric.urgent ? 'text-red-600' : ''}`}>
              {metric.value}
            </span>
            <span className="shrink-0 text-[11px] font-semibold text-ink/60">{metric.label}</span>
          </div>
          {metric.showProgressBar && (
            <div
              role="progressbar" aria-label={`Progress ${metric.pct}%`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={metric.pct}
              className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-ink/10"
            >
              <div className="h-full rounded-full bg-candy transition-all motion-reduce:transition-none" style={{ width: `${Math.min(100, Math.max(0, metric.pct))}%`, background: accent }} />
            </div>
          )}
        </div>

        {(cosplay.budget || spentAmt > 0) && sortKey !== 'spent' && sortKey !== 'remaining' && (
          <p className="truncate text-xs text-ink/60">
            💰 {money(spentAmt)}{cosplay.budget ? ` of ${money(cosplay.budget)}` : ' spent'}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          {sortKey !== 'time' && <span className="rounded-full bg-lilac/25 px-2 py-0.5">⏱️ {formatMinutes(minutes)}</span>}
          {elapsed && sortKey !== 'started' && <span className="rounded-full bg-butter/50 px-2 py-0.5">🗓️ {elapsed}</span>}
          {dlLabel && sortKey !== 'deadline' && (
            <span className={`rounded-full px-2 py-0.5 ${urgent ? 'bg-red-100 text-red-700' : 'bg-sky/30'}`}>
              📅 {dlLabel}
            </span>
          )}
          {pace && (
            <span className={`rounded-full px-2 py-0.5 ${pace.level === 'crunch' ? 'bg-red-100 text-red-700' : pace.level === 'busy' ? 'bg-butter/70' : 'bg-mint/45'}`}>
              {pace.label}
            </span>
          )}
          {!metric.showProgressBar && (
            <span className="rounded-full bg-ink/10 px-2 py-0.5">{metric.pct}% done</span>
          )}
        </div>
      </div>
    </article>
  )
}
