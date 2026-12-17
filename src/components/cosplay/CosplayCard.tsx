import Link from 'next/link'
import { deadlineLabel, elapsedLabel } from '@/lib/domain/dates'
import { daysUntil, formatMinutes, minutesSpent, progressPercent, spent } from '@/lib/domain/progress'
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
      className={`z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-xl text-amber-500 shadow transition hover:scale-110 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${className}`}
    >
      <span aria-hidden="true">{cosplay.is_favourite ? '⭐' : '☆'}</span>
    </button>
  )
}

export function CosplayCard({ cosplay, coverUrl, onToggleFavourite, currency }: CosplayItemProps & { currency: string }) {
  const pct = progressPercent(cosplay.items, cosplay.status)
  const minutes = minutesSpent(cosplay.time_logs)
  const days = cosplay.deadline ? daysUntil(cosplay.deadline) : null
  const dlLabel = deadlineLabel(cosplay.deadline, cosplay.status)
  const urgent = dlLabel !== null && days !== null && days <= 7
  const elapsed = elapsedLabel(cosplay.started_at, cosplay.finished_at, cosplay.status)
  const spentAmt = spent(cosplay.items)
  const money = (n: number) => { try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(n) } catch { return `${n}` } }
  const accent = cosplay.color ?? undefined
  return (
    <article className="sticker relative flex flex-col overflow-hidden" style={accent ? { borderColor: accent } : undefined}>
      <div className="relative h-44 w-full">
        <CosplayCover url={coverUrl} name={cosplay.character_name} />
        <span className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold ${STATUS_STYLES[cosplay.status]}`}>
          {cosplay.is_archived ? '📦 Archived' : STATUS_LABELS[cosplay.status]}
        </span>
        <FavouriteButton cosplay={cosplay} onToggle={onToggleFavourite} className="absolute right-3 top-3" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display truncate text-xl font-semibold">
              <Link href={`/cosplays/${cosplay.id}`} className="after:absolute after:inset-0 after:content-[''] after:z-0 focus-visible:outline-2 focus-visible:outline-ink">
                {cosplay.character_name}
              </Link>
            </h3>
            <p className="truncate text-sm text-ink/70">
              {[cosplay.series, cosplay.variant].filter(Boolean).join(' · ') || 'No series yet'}
            </p>
          </div>
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <span className="font-display text-3xl font-bold leading-none">{Math.round(pct)}%</span>
            <span className="text-xs font-semibold text-ink/60">progress</span>
          </div>
          <div
            role="progressbar" aria-label={`Progress ${Math.round(pct)}%`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}
            className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-ink/10"
          >
            <div className="h-full rounded-full bg-candy transition-all motion-reduce:transition-none" style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: accent }} />
          </div>
        </div>
        {(cosplay.budget !== null || spentAmt > 0) && (
          <p className="text-xs text-ink/60">
            💰 {money(spentAmt)}{cosplay.budget !== null ? ` of ${money(cosplay.budget)}` : ' spent'}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="rounded-full bg-lilac/25 px-2.5 py-1">⏱️ {formatMinutes(minutes)}</span>
          {elapsed && <span className="rounded-full bg-butter/50 px-2.5 py-1">🗓️ {elapsed}</span>}
          {dlLabel && (
            <span className={`rounded-full px-2.5 py-1 ${urgent ? 'bg-red-100 text-red-700' : 'bg-sky/30'}`}>
              📅 {dlLabel}
            </span>
          )}
        </div>
      </div>
    </article>
  )
}
