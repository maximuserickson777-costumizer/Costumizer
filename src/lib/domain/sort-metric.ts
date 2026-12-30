import { deadlineLabel, effectiveDeadline, elapsedLabel, isDeadlineUrgent } from './dates'
import { budgetRemaining, formatMinutes, minutesSpent, progressPercent, spent } from './progress'
import type { SortKey } from './sort-filter'
import type { CosplaySummary } from './types'

export interface CardMetric {
  value: string
  label: string
  short: string
  showProgressBar: boolean
  pct: number
  urgent?: boolean
}

function formatMoneyCompact(n: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n)
  } catch {
    return `${Math.round(n)} ${currency}`
  }
}

function formatShortDate(raw: string | null): string | null {
  if (!raw) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(raw)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/**
 * Computes the primary metric to show on a cosplay card / icon based on the active sort key.
 */
export function cardSortMetric(
  cosplay: CosplaySummary,
  sortKey: SortKey,
  currency: string,
  now: Date = new Date(),
): CardMetric {
  const pct = Math.round(progressPercent(cosplay.items, cosplay.status))
  const spentAmt = spent(cosplay.items)

  switch (sortKey) {
    case 'progress':
    case 'name':
      return { value: `${pct}%`, label: 'progress', short: `${pct}%`, showProgressBar: true, pct }

    case 'time': {
      const m = formatMinutes(minutesSpent(cosplay.time_logs))
      return { value: m, label: 'time spent', short: m, showProgressBar: false, pct }
    }

    case 'spent': {
      const money = formatMoneyCompact(spentAmt, currency)
      return { value: money, label: 'money spent', short: money, showProgressBar: false, pct }
    }

    case 'remaining': {
      const rem = budgetRemaining(cosplay.budget, spentAmt)
      if (rem === null) {
        return { value: 'No budget', label: 'budget left', short: 'No budget', showProgressBar: false, pct }
      }
      if (rem < 0) {
        const over = formatMoneyCompact(-rem, currency)
        return { value: `${over} over`, label: 'over budget', short: `-${over}`, showProgressBar: false, pct, urgent: true }
      }
      const left = formatMoneyCompact(rem, currency)
      return { value: left, label: 'budget left', short: `${left} left`, showProgressBar: false, pct }
    }

    case 'deadline': {
      if (cosplay.status === 'completed') {
        return { value: 'Completed', label: 'deadline', short: 'Completed', showProgressBar: false, pct }
      }
      const eff = effectiveDeadline(cosplay.deadline, cosplay.event_deadlines, now)
      const dl = deadlineLabel(eff, cosplay.status, now)
      if (!dl) {
        return { value: 'No deadline', label: 'deadline', short: 'No deadline', showProgressBar: false, pct }
      }
      const urgent = isDeadlineUrgent(eff, cosplay.status, now)
      return { value: dl, label: 'deadline', short: dl, showProgressBar: false, pct, urgent }
    }

    case 'started': {
      const el = elapsedLabel(cosplay.started_at, cosplay.finished_at, cosplay.status, now)
      if (el) {
        return { value: el, label: 'time elapsed', short: el, showProgressBar: false, pct }
      }
      const d = formatShortDate(cosplay.started_at)
      return { value: d ?? 'Not started', label: 'start date', short: d ?? 'Not started', showProgressBar: false, pct }
    }

    case 'updated': {
      const d = formatShortDate(cosplay.updated_at) ?? '—'
      return { value: d, label: 'updated', short: d, showProgressBar: false, pct }
    }

    case 'created': {
      const d = formatShortDate(cosplay.created_at) ?? '—'
      return { value: d, label: 'created', short: d, showProgressBar: false, pct }
    }
  }
}
