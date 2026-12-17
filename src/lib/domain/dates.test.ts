import { describe, expect, it } from 'vitest'
import { deadlineLabel, elapsedLabel, isDeadlineUrgent, validateFinishDate, validateStartDate } from './dates'

const now = new Date(2026, 11, 16, 15, 30) // 2026-12-16 local

describe('deadlineLabel', () => {
  it('formats future, today, past', () => {
    expect(deadlineLabel('2026-12-28', 'in_progress', now)).toBe('12 days left')
    expect(deadlineLabel('2026-12-17', 'planning', now)).toBe('1 day left')
    expect(deadlineLabel('2026-12-16', 'in_progress', now)).toBe('Due today!')
    expect(deadlineLabel('2026-12-15', 'in_progress', now)).toBe('1 day overdue')
    expect(deadlineLabel('2026-12-13', 'in_progress', now)).toBe('3 days overdue')
  })
  it('is null without deadline or when completed', () => {
    expect(deadlineLabel(null, 'in_progress', now)).toBeNull()
    expect(deadlineLabel('2026-12-28', 'completed', now)).toBeNull()
  })
})

describe('elapsedLabel', () => {
  it('counts inclusive days in progress', () => {
    expect(elapsedLabel('2026-12-16', null, 'in_progress', now)).toBe('Day 1')
    expect(elapsedLabel('2026-11-24', null, 'in_progress', now)).toBe('Day 23')
  })
  it('reports total days when completed', () => {
    expect(elapsedLabel('2026-12-01', '2026-12-01', 'completed', now)).toBe('Took 1 day')
    expect(elapsedLabel('2026-11-01', '2026-12-11', 'completed', now)).toBe('Took 41 days')
  })
  it('is null when not started', () => {
    expect(elapsedLabel(null, null, 'planning', now)).toBeNull()
    expect(elapsedLabel(null, '2026-12-01', 'completed', now)).toBeNull()
  })
})

describe('date validation', () => {
  it('rejects future start dates', () => {
    expect(validateStartDate('2026-12-16', now)).toBeNull()
    expect(validateStartDate('2026-12-17', now)).not.toBeNull()
    expect(validateStartDate('', now)).not.toBeNull()
  })
  it('rejects finish before start or in the future', () => {
    expect(validateFinishDate('2026-12-10', '2026-12-01', now)).toBeNull()
    expect(validateFinishDate('2026-12-01', '2026-12-01', now)).toBeNull()
    expect(validateFinishDate('2026-11-30', '2026-12-01', now)).not.toBeNull()
    expect(validateFinishDate('2026-12-20', '2026-12-01', now)).not.toBeNull()
    expect(validateFinishDate('2026-12-10', null, now)).toBeNull()
  })
})

describe('isDeadlineUrgent', () => {
  it('is urgent when overdue or within 7 days', () => {
    expect(isDeadlineUrgent('2026-12-10', 'in_progress', now)).toBe(true)
    expect(isDeadlineUrgent('2026-12-23', 'in_progress', now)).toBe(true)
  })
  it('is not urgent beyond 7 days, without deadline, or when completed', () => {
    expect(isDeadlineUrgent('2026-12-24', 'in_progress', now)).toBe(false)
    expect(isDeadlineUrgent(null, 'in_progress', now)).toBe(false)
    expect(isDeadlineUrgent('2026-12-10', 'completed', now)).toBe(false)
  })
})
