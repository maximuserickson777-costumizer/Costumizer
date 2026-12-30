import type { CosplayStatus, Item, ItemStatus, TimeLog } from './types'

type CostItem = Pick<Item, 'price' | 'quantity' | 'status' | 'estimated_price' | 'shipping_cost'>

const cents = (x: number) => Math.round(x * 100) / 100

export function itemShipping(i: Pick<Item, 'shipping_cost'>): number {
  return i.shipping_cost ?? 0
}

export function itemCost(i: CostItem): number {
  return cents((i.price ?? 0) * (i.quantity ?? 1) + (i.shipping_cost ?? 0))
}

export function itemEstimatedCost(i: CostItem): number {
  const unit = i.estimated_price ?? i.price ?? 0
  return cents(unit * (i.quantity ?? 1) + (i.shipping_cost ?? 0))
}

/** Money spent: items that are ordered/being made or done. */
export function spent(items: CostItem[]): number {
  return cents(
    items
      .filter((i) => i.status === 'in_progress' || i.status === 'done')
      .reduce((sum, i) => sum + itemCost(i), 0),
  )
}

export function estimatedTotal(items: CostItem[]): number {
  return cents(items.reduce((sum, i) => sum + itemEstimatedCost(i), 0))
}

export function shippingTotal(items: Pick<Item, 'shipping_cost' | 'status'>[]): number {
  return cents(items.reduce((sum, i) => sum + (i.shipping_cost ?? 0), 0))
}

type ProgressItem = Pick<Item, 'status'> & {
  id?: string
  item_steps?: { is_done: boolean }[]
}

export function stepsProgressPercent(steps: { is_done: boolean }[]): number {
  if (steps.length === 0) return 0
  const done = steps.filter((s) => s.is_done).length
  return Math.round((done / steps.length) * 100)
}

export function progressPercent(
  items: ProgressItem[],
  status: CosplayStatus,
  stepsByItem?: Record<string, { is_done: boolean }[]>,
): number {
  if (status === 'completed') return 100
  if (items.length === 0) return 0
  let total = 0
  for (const item of items) {
    if (item.status === 'done') {
      total += 1
      continue
    }
    const steps = (item.id && stepsByItem ? stepsByItem[item.id] : undefined) ?? item.item_steps
    if (steps && steps.length > 0) {
      total += steps.filter((s) => s.is_done).length / steps.length
    }
  }
  return Math.round((total / items.length) * 100)
}

export function budgetRemaining(budget: number | null, spentAmount: number): number | null {
  if (budget === null || budget === undefined) return null
  return cents(budget - spentAmount)
}

export function minutesSpent(logs: Pick<TimeLog, 'minutes'>[]): number {
  return logs.reduce((sum, l) => sum + l.minutes, 0)
}

export function formatMinutes(m: number): string {
  const h = Math.floor(m / 60)
  const min = m % 60
  if (h === 0) return `${min}m`
  return min === 0 ? `${h}h` : `${h}h ${min}m`
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar date as YYYY-MM-DD (not UTC). */
export function todayLocal(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Whole calendar days from today (local) to `date` (YYYY-MM-DD). */
export function daysUntil(date: string, now: Date = new Date()): number {
  const [y, m, d] = date.split('-').map(Number)
  const target = Date.UTC(y, m - 1, d)
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((target - today) / 86_400_000)
}

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount)
  } catch {
    return `${amount.toFixed(2)} ${currency}`
  }
}

export function nextItemStatus(s: ItemStatus): ItemStatus {
  return s === 'todo' ? 'in_progress' : s === 'in_progress' ? 'done' : 'todo'
}
