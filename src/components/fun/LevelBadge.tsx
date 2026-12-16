import type { LevelInfo } from '@/lib/domain/gamification'

export function LevelBadge({ level }: { level: LevelInfo }) {
  const pct = Math.round(Math.min(1, Math.max(0, level.fraction)) * 100)
  return (
    <div className="flex items-center gap-4">
      <div aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-butter text-3xl shadow-inner">{level.emoji}</div>
      <div className="min-w-0 flex-1">
        <p className="font-display text-xl font-semibold">Lv {level.level} · {level.title}</p>
        <div
          role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
          aria-label={level.nextMin ? `${level.xp} of ${level.nextMin} XP to next level` : 'Max level'}
          className="mt-1 h-3 overflow-hidden rounded-full bg-ink/10"
        >
          <div className="h-full rounded-full bg-gradient-to-r from-lilac to-pink-300 transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1 text-xs text-ink/70">
          {level.nextMin ? `${level.xp} / ${level.nextMin} XP — ${level.nextMin - level.xp} to go!` : `${level.xp} XP — max level, you legend! 👑`}
        </p>
      </div>
    </div>
  )
}
