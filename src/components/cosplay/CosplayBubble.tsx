import Link from 'next/link'
import { ProgressRing } from '@/components/ui/ProgressRing'
import { Tooltip } from '@/components/ui/Tooltip'
import { deadlineLabel } from '@/lib/domain/dates'
import { progressPercent } from '@/lib/domain/progress'
import { CosplayCover } from './CosplayCover'
import type { CosplayItemProps } from './CosplayCard'

export function CosplayBubble({ cosplay, coverUrl }: Omit<CosplayItemProps, 'onToggleFavourite'>) {
  const pct = Math.round(progressPercent(cosplay.items, cosplay.status))
  const dl = deadlineLabel(cosplay.deadline, cosplay.status)
  const label = `${cosplay.character_name}${cosplay.series ? ` (${cosplay.series})` : ''} · ${pct}%${dl ? ` · ${dl}` : ''}`
  return (
    <Tooltip label={label}>
      <Link
        href={`/cosplays/${cosplay.id}`}
        aria-label={label}
        className="relative inline-flex rounded-full transition-transform duration-200 hover:scale-110 focus-visible:scale-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink motion-reduce:transition-none motion-reduce:hover:scale-100"
      >
        <ProgressRing value={pct} size={88} stroke={6} color={cosplay.color ?? undefined} decorative>
          <span className="block h-[72px] w-[72px] overflow-hidden rounded-full">
            <CosplayCover url={coverUrl} name={cosplay.character_name} className="!text-2xl" />
          </span>
        </ProgressRing>
        {cosplay.is_favourite && (
          <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-white text-xs shadow">⭐</span>
        )}
      </Link>
    </Tooltip>
  )
}
