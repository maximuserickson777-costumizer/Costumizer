import { describe, expect, it } from 'vitest'
import { crunchPace, deadlineLabel, effectiveDeadline, elapsedLabel, isDeadlineUrgent, validateFinishDate, validateStartDate } from './dates'

const now = new Date(2026, 11, 16, 15, 30) // 2026-12-16 15:30 local

describe('deadlineLabel', () => {
  it('formats future days/hours, today, and overdue days/hours', () => {
    // 2026-12-28 00:00 minus 2026-12-16 15:30 = 11d 8h 30m -> 11d 8h left
    expect(deadlineLabel('2026-12-28', 'in_progress', now)).toBe('11d 8h left')
    // Tomorrow 00:00 minus 15:30 = 8h 30m -> 8h left
    expect(deadlineLabel('2026-12-17', 'planning', now)).toBe('8h left')
    expect(deadlineLabel('2026-12-16', 'in_progress', now)).toBe('Due today!')
    // Yesterday ended at 2026-12-16 00:00 -> 15h 30m ago -> 15h overdue
    expect(deadlineLabel('2026-12-15', 'in_progress', now)).toBe('15h overdue')
    // 2026-12-13 ended at 2026-12-14 00:00 -> 2d 15h 30m ago -> 2d 15h overdue
    expect(deadlineLabel('2026-12-13', 'in_progress', now)).toBe('2d 15h overdue')
  })
  it('is null without deadline or when completed', () => {
    expect(deadlineLabel(null, 'in_progress', now)).toBeNull()
    expect(deadlineLabel('2026-12-28', 'completed', now)).toBeNull()
  })
})

describe('elapsedLabel', () => {
  it('splits active elapsed time into years, months, and days', () => {
    expect(elapsedLabel('2026-12-16', null, 'in_progress', now)).toBe('Started today')
    expect(elapsedLabel('2026-11-24', null, 'in_progress', now)).toBe('22d elapsed')
    expect(elapsedLabel('2026-10-10', null, 'in_progress', now)).toBe('2mo 6d elapsed')
    expect(elapsedLabel('2025-09-12', null, 'in_progress', now)).toBe('1y 3mo 4d elapsed')
  })
  it('reports total duration in years, months, and days when completed', () => {
    expect(elapsedLabel('2026-12-01', '2026-12-01', 'completed', now)).toBe('Took 1 day')
    expect(elapsedLabel('2026-12-01', '2026-12-05', 'completed', now)).toBe('Took 5 days')
    expect(elapsedLabel('2026-11-01', '2026-12-11', 'completed', now)).toBe('Took 1mo 10d')
    expect(elapsedLabel('2025-10-01', '2026-12-11', 'completed', now)).toBe('Took 1y 2mo 10d')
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
  it('allows any past or today finish date and rejects future dates', () => {
    expect(validateFinishDate('2026-12-16', now)).toBeNull()
    expect(validateFinishDate('2026-12-10', now)).toBeNull()
    expect(validateFinishDate('2020-01-01', now)).toBeNull()
    expect(validateFinishDate('2026-12-17', now)).not.toBeNull()
    expect(validateFinishDate('', now)).not.toBeNull()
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

describe('effectiveDeadline', () => {
  it('uses event start_date or planned_day (the later of the two)', () => {
    expect(effectiveDeadline(null, [{ start_date: '2026-12-20', planned_day: null }], now)).toBe('2026-12-20')
    expect(effectiveDeadline(null, [{ start_date: '2026-12-20', planned_day: '2026-12-22' }], now)).toBe('2026-12-22')
    expect(effectiveDeadline(null, [{ start_date: '2026-12-20', planned_day: '2026-12-19' }], now)).toBe('2026-12-20')
  })

  it('manual deadline overrides while today or future, and falls back to event when past', () => {
    const ev = [{ start_date: '2026-12-25', planned_day: '2026-12-27' }]
    expect(effectiveDeadline('2026-12-18', ev, now)).toBe('2026-12-18')
    expect(effectiveDeadline('2026-12-16', ev, now)).toBe('2026-12-16')
    // Past manual deadline defaults back to the event / planned day (later of the two)
    expect(effectiveDeadline('2026-12-10', ev, now)).toBe('2026-12-27')
    // Past manual deadline with no event keeps manual deadline
    expect(effectiveDeadline('2026-12-10', [], now)).toBe('2026-12-10')
  })

  it('picks soonest upcoming event when multiple events are linked', () => {
    const links = [
      { start_date: '2026-11-01', planned_day: null },
      { start_date: '2027-02-01', planned_day: null },
      { start_date: '2026-12-20', planned_day: '2026-12-21' },
    ]
    expect(effectiveDeadline(null, links, now)).toBe('2026-12-21')
  })

  it('computes con crunch pace levels', () => {
    expect(crunchPace(0, '2026-12-25', 'in_progress', now)).toBeNull()
    expect(crunchPace(3, '2026-12-25', 'completed', now)).toBeNull()
    expect(crunchPace(2, '2027-01-20', 'in_progress', now)?.level).toBe('calm')
    expect(crunchPace(5, '2026-12-30', 'in_progress', now)?.level).toBe('busy')
    expect(crunchPace(5, '2026-12-20', 'in_progress', now)?.level).toBe('crunch')
    expect(crunchPace(2, '2026-12-15', 'in_progress', now)?.level).toBe('crunch')
  })
})
