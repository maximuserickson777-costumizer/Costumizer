import { describe, it, expect } from 'vitest'
import { shouldPromptBudget } from './budget'

describe('shouldPromptBudget', () => {
  it('prompts when no budget, first item, not dismissed', () => {
    expect(shouldPromptBudget(null, 0, false)).toBe(true)
  })
  it('does not prompt when a budget exists', () => {
    expect(shouldPromptBudget(100, 0, false)).toBe(false)
    expect(shouldPromptBudget(0, 0, false)).toBe(false)
  })
  it('does not prompt when items already existed', () => {
    expect(shouldPromptBudget(null, 1, false)).toBe(false)
  })
  it('does not prompt when dismissed', () => {
    expect(shouldPromptBudget(null, 0, true)).toBe(false)
  })
})
