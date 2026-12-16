export type BudgetBarProps = { spent: number; budget: number; currency: string }

export function BudgetBar({ spent, budget, currency }: BudgetBarProps) {
  let fmt: Intl.NumberFormat
  try { fmt = new Intl.NumberFormat(undefined, { style: 'currency', currency }) } catch { fmt = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }) }
  const over = budget > 0 && spent > budget
  const pct = budget > 0 ? Math.min(100, (spent / budget) * 100) : 0
  return (
    <div className="w-full">
      <div className="mb-1 flex justify-between text-sm font-semibold">
        <span className={over ? 'text-red-600' : ''}>{fmt.format(spent)} spent</span>
        <span>{budget > 0 ? `of ${fmt.format(budget)}` : 'no budget set'}</span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Budget used">
        <div className="h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${pct}%`, background: over ? '#ef4444' : 'var(--color-mint)' }} />
      </div>
      {over && <p className="mt-1 text-xs text-red-600">Over budget by {fmt.format(spent - budget)} 💸</p>}
    </div>
  )
}
