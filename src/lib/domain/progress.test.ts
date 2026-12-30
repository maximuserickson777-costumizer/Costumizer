import { describe, it, expect } from 'vitest'
import {
  itemCost, spent, estimatedTotal, progressPercent, stepsProgressPercent, budgetRemaining,
  minutesSpent, formatMinutes, todayLocal, daysUntil, formatMoney, nextItemStatus,
} from './progress'

const d = { price: 1, quantity: 1, status: 'done' as const }
const t = { price: 1, quantity: 1, status: 'todo' as const }
const items = [
  { price: 10, quantity: 2, status: 'done' as const },
  { price: 5, quantity: 1, status: 'in_progress' as const },
  { price: 100, quantity: 1, status: 'todo' as const },
  { price: null, quantity: 1, status: 'done' as const },
]

describe('progress helpers', () => {
  it('itemCost', () => {
    expect(itemCost({ price: null, quantity: 2, status: 'done' })).toBe(0)
    expect(itemCost({ price: 4.5, quantity: null as unknown as number, status: 'done' })).toBe(4.5)
  })
  it('spent and estimatedTotal', () => {
    expect(spent(items)).toBe(25)
    expect(estimatedTotal(items)).toBe(125)
    expect(spent([{ price: 0.1, quantity: 3, status: 'done' }])).toBe(0.3)
  })
  it('progressPercent', () => {
    expect(progressPercent(items, 'in_progress')).toBe(50)
    expect(progressPercent([], 'planning')).toBe(0)
    expect(progressPercent([t], 'completed')).toBe(100)
    expect(progressPercent([d, t, t], 'in_progress')).toBe(33)
    // Steps contribute equally within each undone item
    expect(progressPercent(
      [{ id: '1', status: 'done' }, { id: '2', status: 'todo' }],
      'in_progress',
      { '2': [{ is_done: true }, { is_done: false }] },
    )).toBe(75)
    // Inline item_steps on summary items work the same way
    expect(progressPercent(
      [{ status: 'todo', item_steps: [{ is_done: true }, { is_done: false }, { is_done: true }, { is_done: false }] }, { status: 'todo' }],
      'in_progress',
    )).toBe(25)
    // Done item counts as 1 even if its steps are incomplete
    expect(progressPercent(
      [{ id: '1', status: 'done' }],
      'in_progress',
      { '1': [{ is_done: false }, { is_done: false }] },
    )).toBe(100)
  })
  it('stepsProgressPercent', () => {
    expect(stepsProgressPercent([])).toBe(0)
    expect(stepsProgressPercent([{ is_done: true }, { is_done: false }, { is_done: true }])).toBe(67)
    expect(stepsProgressPercent([{ is_done: true }])).toBe(100)
  })
  it('budgetRemaining', () => {
    expect(budgetRemaining(null, 25)).toBeNull()
    expect(budgetRemaining(20, 25)).toBe(-5)
  })
  it('minutes', () => {
    expect(minutesSpent([{ minutes: 10 }, { minutes: 35 }])).toBe(45)
    expect(formatMinutes(0)).toBe('0m')
    expect(formatMinutes(45)).toBe('45m')
    expect(formatMinutes(135)).toBe('2h 15m')
    expect(formatMinutes(120)).toBe('2h')
  })
  it('dates use local calendar', () => {
    expect(todayLocal(new Date(2026, 11, 31, 23, 30))).toBe('2026-12-31')
    expect(daysUntil('2027-01-02', new Date(2026, 11, 31, 23, 0))).toBe(2)
    expect(daysUntil('2026-12-30', new Date(2026, 11, 31, 9))).toBe(-1)
    expect(daysUntil('2026-12-31', new Date(2026, 11, 31, 9))).toBe(0)
  })
  it('formatMoney', () => {
    expect(formatMoney(12.5, 'USD')).toBe('$12.50')
    expect(formatMoney(5, 'NOPE')).toBe('5.00 NOPE')
  })
  it('nextItemStatus cycles', () => {
    expect(nextItemStatus('todo')).toBe('in_progress')
    expect(nextItemStatus('in_progress')).toBe('done')
    expect(nextItemStatus('done')).toBe('todo')
  })
  it('supports estimated_price and shipping_cost in totals', () => {
    const items = [
      { price: 40, estimated_price: 50, shipping_cost: 8, quantity: 1, status: 'done' as const },
      { price: null, estimated_price: 25, shipping_cost: 5, quantity: 2, status: 'todo' as const },
    ]
    expect(spent(items)).toBe(48)
    expect(estimatedTotal(items)).toBe(113)
  })
})
