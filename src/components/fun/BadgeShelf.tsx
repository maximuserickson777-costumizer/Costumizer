import { BADGES, earnedBadges } from '@/lib/domain/gamification'
import type { UserStats } from '@/lib/domain/types'

export function BadgeShelf({ stats }: { stats: UserStats }) {
  const earnedCount = earnedBadges(stats).length
  const total = BADGES.length
  const pct = total > 0 ? Math.round((earnedCount / total) * 100) : 0

  return (
    <div className="flex flex-col gap-4">
      <div className="sticker !transform-none flex flex-col gap-2 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-display text-lg font-semibold">
            {earnedCount} of {total} badges earned
          </p>
          <span className="text-sm font-bold text-ink/70 tabular-nums">{pct}%</span>
        </div>
        <div
          role="progressbar"
          aria-label={`${earnedCount} of ${total} badges earned`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="h-3 overflow-hidden rounded-full bg-ink/10"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-lilac to-candy transition-[width] duration-700 motion-reduce:transition-none"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {BADGES.map((b) => {
          const earned = b.earned(stats)
          return (
            <li key={b.code} className={`flex flex-col items-center gap-1 rounded-2xl border-2 p-3 text-center ${earned ? 'border-butter bg-butter/40' : 'border-ink/10 bg-ink/5'}`}>
              <span aria-hidden="true" className={`text-3xl ${earned ? '' : 'opacity-40 grayscale'}`}>{earned ? b.emoji : '🔒'}</span>
              <span className={`font-display text-sm font-semibold ${earned ? '' : 'text-ink/60'}`}>{b.name}</span>
              <span className="text-xs text-ink/70">{b.description}</span>
              <span className="sr-only">{earned ? 'Earned' : 'Locked'}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
