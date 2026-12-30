import { describe, expect, it } from 'vitest'
import {
  applyPriceResult, checkedStatus, completePatch, insertLog, nextPosition, elapsedMinutes, formatClock, itemStatusPatch, manualMinutes,
  parseTimer, priceFailureMessage, reopenPatch, startPatch, stepsLabel, taskDonePatch,
} from './detail-helpers'

const NOW = new Date(2026, 11, 16, 10, 0, 0)
const empty = { name: '', price: '', store: '', image_url: '' }

describe('done patches', () => {
  it('sets done_at only for done items', () => {
    expect(itemStatusPatch('done', NOW)).toEqual({ status: 'done', done_at: NOW.toISOString() })
    expect(itemStatusPatch('todo', NOW)).toEqual({ status: 'todo', done_at: null })
    expect(itemStatusPatch('in_progress', NOW).done_at).toBeNull()
  })
  it('task patch', () => {
    expect(taskDonePatch(true, NOW).done_at).toBe(NOW.toISOString())
    expect(taskDonePatch(false, NOW)).toEqual({ is_done: false, done_at: null })
  })
})

describe('lifecycle', () => {
  it('start stamps today', () => expect(startPatch(NOW)).toEqual({ status: 'in_progress', started_at: '2026-12-16' }))
  it('complete stamps today and keeps started_at', () => {
    expect(completePatch({ started_at: '2026-11-01' }, NOW)).toEqual({ status: 'completed', finished_at: '2026-12-16', started_at: '2026-11-01' })
    expect(completePatch({ started_at: null }, NOW).started_at).toBe('2026-12-16')
  })
  it('start uses a chosen date', () => expect(startPatch('2026-12-01')).toEqual({ status: 'in_progress', started_at: '2026-12-01' }))
  it('complete uses a chosen date and adjusts missing or later start dates', () => {
    expect(completePatch({ started_at: '2026-11-01' }, '2026-12-10')).toEqual({ status: 'completed', finished_at: '2026-12-10', started_at: '2026-11-01' })
    expect(completePatch({ started_at: null }, '2026-12-10')).toEqual({ status: 'completed', finished_at: '2026-12-10', started_at: '2026-12-10' })
    expect(completePatch({ started_at: '2026-12-15' }, '2026-12-01')).toEqual({ status: 'completed', finished_at: '2026-12-01', started_at: '2026-12-01' })
  })
  it('reopen clears finished_at', () => expect(reopenPatch()).toEqual({ status: 'in_progress', finished_at: null }))
})

describe('timer', () => {
  it('parses valid state', () => {
    expect(parseTimer('{"cosplayId":"a","startedAt":5}')).toEqual({ cosplayId: 'a', startedAt: 5 })
    expect(parseTimer('{"cosplayId":"a","startedAt":5,"itemId":"i1"}')).toEqual({ cosplayId: 'a', startedAt: 5, itemId: 'i1' })
  })
  it('rejects junk', () => {
    for (const raw of [null, '', 'nope', '{}', '{"cosplayId":"a"}', '{"cosplayId":"","startedAt":5}', '{"cosplayId":"a","startedAt":"x"}', 'null', '{"cosplayId":"a","startedAt":-1}'])
      expect(parseTimer(raw)).toBeNull()
  })
  it('rounds up, min 1', () => {
    expect(elapsedMinutes(0, 0)).toBe(1)
    expect(elapsedMinutes(0, 1000)).toBe(1)
    expect(elapsedMinutes(0, 60_000)).toBe(1)
    expect(elapsedMinutes(0, 60_001)).toBe(2)
    expect(elapsedMinutes(0, 5 * 60_000)).toBe(5)
    expect(elapsedMinutes(1000, 0)).toBe(1)
  })
  it('formats clock', () => {
    expect(formatClock(65_000)).toBe('01:05')
    expect(formatClock(3_661_000)).toBe('1:01:01')
  })
  it('manual minutes', () => {
    expect(manualMinutes('1', '30')).toBe(90)
    expect(manualMinutes('', '45')).toBe(45)
    expect(manualMinutes('0.5', '')).toBe(30)
    expect(manualMinutes('', '')).toBeNull()
    expect(manualMinutes('-1', '5')).toBeNull()
    expect(manualMinutes('x', '5')).toBeNull()
  })
})

describe('applyPriceResult', () => {
  const ok = { ok: true as const, price: 12, currency: 'USD', title: 'Cool Wig', image: 'http://i/x.png', store: 'Etsy' }
  it('prefills everything on success', () => {
    const r = applyPriceResult(ok, empty, 'USD')
    expect(r.patch).toEqual({ name: 'Cool Wig', price: '12', store: 'Etsy', image_url: 'http://i/x.png' })
    expect(r.message).toBeNull()
  })
  it('does not overwrite typed values', () => {
    const r = applyPriceResult(ok, { ...empty, name: 'Mine', store: 'S' }, 'USD')
    expect(r.patch.name).toBeUndefined()
    expect(r.patch.store).toBeUndefined()
  })
  it('accepts null currency', () => expect(applyPriceResult({ ...ok, currency: null }, empty, 'USD').patch.price).toBe('12'))
  it('warns on currency mismatch and skips price', () => {
    const r = applyPriceResult({ ...ok, price: 12, currency: 'gbp' }, empty, 'USD')
    expect(r.patch.price).toBeUndefined()
    expect(r.message).toBe('This shop listed GBP 12.00 — enter the price in USD')
  })
  it('friendly failure keeps title', () => {
    const r = applyPriceResult({ ok: false, reason: 'blocked', store: 'Amazon', title: 'Thing' }, empty, 'USD')
    expect(r.ok).toBe(false)
    expect(r.message).toBe("Amazon didn't let us peek 🙈 — type the price in")
    expect(r.patch.name).toBe('Thing')
  })
  it('covers every reason', () => {
    for (const k of ['blocked', 'no_price', 'timeout', 'invalid_url', 'unauthorized', 'fetch_failed'] as const)
      expect(priceFailureMessage(k)).toBeTruthy()
  })
})

describe('items & steps helpers', () => {
  it('checkmark maps to done/todo', () => {
    expect(checkedStatus(true)).toBe('done')
    expect(checkedStatus(false)).toBe('todo')
  })
  it('nextPosition is one past the max (0 when empty)', () => {
    expect(nextPosition([])).toBe(0)
    expect(nextPosition([{ position: 0 }, { position: 4 }, { position: 2 }])).toBe(5)
  })
  it('insertLog keeps logged_on desc order, newest first within a day', () => {
    const logs = [{ id: 'a', logged_on: '2026-12-15' }, { id: 'b', logged_on: '2026-12-10' }]
    expect(insertLog(logs, { id: 'n', logged_on: '2026-12-16' }).map((l) => l.id)).toEqual(['n', 'a', 'b'])
    expect(insertLog(logs, { id: 'n', logged_on: '2026-12-12' }).map((l) => l.id)).toEqual(['a', 'n', 'b'])
    expect(insertLog(logs, { id: 'n', logged_on: '2026-12-15' }).map((l) => l.id)).toEqual(['n', 'a', 'b'])
    expect(insertLog(logs, { id: 'n', logged_on: '2026-01-01' }).map((l) => l.id)).toEqual(['a', 'b', 'n'])
  })
  it('stepsLabel counts done steps', () => {
    expect(stepsLabel([])).toBe('Steps')
    expect(stepsLabel([{ is_done: true }, { is_done: false }, { is_done: true }])).toBe('Steps (2/3)')
  })
})
