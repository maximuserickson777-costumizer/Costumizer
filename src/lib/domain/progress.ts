import type { CosplayStatus, Item, ItemStatus, TimeLog } from './types'

type CostItem = Pick<Item, 'price' | 'quantity' | 'status'>

const cents = (x: number) => Math.round(x * 100) / 100

export function itemCost(i: CostItem): number {
  return (i.price ?? 0) * (i.quantity ?? 1)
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
  return cents(items.reduce((sum, i) => sum + itemCost(i), 0))
}

export function progressPercent(items: Pick<Item, 'status'>[], status: CosplayStatus): number {
  if (status === 'completed') return 100
  if (items.length === 0) return 0
  const done = items.filter((i) => i.status === 'done').length
  return Math.round((done / items.length) * 100)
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
