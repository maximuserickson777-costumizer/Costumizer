import { BADGES } from '@/lib/domain/gamification'
import type { UserStats } from '@/lib/domain/types'

export function BadgeShelf({ stats }: { stats: UserStats }) {
  return (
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
  )
}
