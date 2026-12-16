import { describe, expect, it } from 'vitest'
import { nextTrapIndex } from './focus'

describe('nextTrapIndex', () => {
  it('wraps forward at the end', () => expect(nextTrapIndex(3, 2, false)).toBe(0))
  it('wraps backward at start or on the dialog itself (-1)', () => {
    expect(nextTrapIndex(3, 0, true)).toBe(2)
    expect(nextTrapIndex(3, -1, true)).toBe(2)
  })
  it('lets the browser handle the middle', () => expect(nextTrapIndex(3, 1, false)).toBeNull())
  it('returns -1 when nothing is focusable', () => expect(nextTrapIndex(0, -1, false)).toBe(-1))
})
