import Link from 'next/link'
import { ProgressRing } from '@/components/ui/ProgressRing'
import { Tooltip } from '@/components/ui/Tooltip'
import { deadlineLabel, effectiveDeadline } from '@/lib/domain/dates'
import { progressPercent } from '@/lib/domain/progress'
import type { SortKey } from '@/lib/domain/sort-filter'
import { cardSortMetric } from '@/lib/domain/sort-metric'
import { CosplayCover } from './CosplayCover'
import type { CosplayItemProps } from './CosplayCard'

export function CosplayBubble({
  cosplay,
  coverUrl,
  size = 'sm',
  sortKey = 'progress',
  currency = 'USD',
}: Omit<CosplayItemProps, 'onToggleFavourite'> & {
  size?: 'sm' | 'lg'
  sortKey?: SortKey
  currency?: string
}) {
  const pct = Math.round(progressPercent(cosplay.items, cosplay.status))
  const metric = cardSortMetric(cosplay, sortKey, currency)
  const dl = deadlineLabel(effectiveDeadline(cosplay.deadline, cosplay.event_deadlines), cosplay.status)
  const displayName = [cosplay.character_name, cosplay.variant].filter(Boolean).join(' · ')
  const label = `${displayName}${cosplay.series ? ` (${cosplay.series})` : ''} · ${metric.short}${dl && sortKey !== 'deadline' ? ` · ${dl}` : ''}`
  const isLg = size === 'lg'

  return (
    <Tooltip label={label}>
      <Link
        href={`/cosplays/${cosplay.id}`}
        aria-label={label}
        className={`group relative inline-flex flex-col items-center gap-2 transition-transform duration-200 hover:scale-105 focus-visible:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink motion-reduce:transition-none motion-reduce:hover:scale-100 ${isLg ? 'w-44 rounded-3xl' : 'rounded-full'}`}
      >
        <span className="relative inline-flex rounded-full">
          <ProgressRing
            value={pct}
            size={isLg ? 176 : 88}
            stroke={isLg ? 10 : 6}
            color={cosplay.color ?? undefined}
            decorative
          >
            <span className={`block overflow-hidden rounded-full ${isLg ? 'h-[148px] w-[148px]' : 'h-[72px] w-[72px]'}`}>
              <CosplayCover url={coverUrl} name={cosplay.character_name} frame={cosplay.cover_frame} className={isLg ? '!text-5xl' : '!text-2xl'} />
            </span>
          </ProgressRing>
          {cosplay.is_favourite && (
            <span
              aria-hidden="true"
              className={`absolute flex items-center justify-center rounded-full bg-white shadow ${isLg ? 'right-1 top-1 h-9 w-9 text-base' : '-right-0.5 -top-0.5 h-6 w-6 text-xs'}`}
            >
              ⭐
            </span>
          )}
        </span>
        {isLg && (
          <span className="w-full text-center">
            <span className="font-display block truncate text-base font-semibold group-hover:underline">
              {displayName}
            </span>
            <span className={`block truncate text-xs font-semibold ${metric.urgent ? 'text-red-600' : 'text-ink/65'}`}>
              {metric.short}
            </span>
          </span>
        )}
      </Link>
    </Tooltip>
  )
}
