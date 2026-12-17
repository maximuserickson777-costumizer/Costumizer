import Link from 'next/link'
import { BudgetBar } from '@/components/ui/BudgetBar'
import { ProgressRing } from '@/components/ui/ProgressRing'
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
  const urgent = days !== null && days < 14 && cosplay.status !== 'completed'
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
          <ProgressRing value={pct} size={56} stroke={7} color={accent} label={`Progress ${Math.round(pct)}%`}>{Math.round(pct)}%</ProgressRing>
        </div>
        <BudgetBar spent={spent(cosplay.items)} budget={cosplay.budget ?? 0} currency={currency} />
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="rounded-full bg-lilac/25 px-2.5 py-1">⏱️ {formatMinutes(minutes)}</span>
          {days !== null && (
            <span className={`rounded-full px-2.5 py-1 ${urgent ? 'bg-red-100 text-red-700' : 'bg-sky/30'}`}>
              📅 {days < 0 ? `${-days}d overdue` : days === 0 ? 'Due today' : `${days}d left`}
            </span>
          )}
        </div>
      </div>
    </article>
  )
}
