import { describe, expect, it } from 'vitest'
import { needsOnboarding } from './onboarding'
import type { Profile } from './types'

const base: Profile = { id: 'u', display_name: null, avatar_url: null, currency: 'USD', created_at: null, onboarded: false, default_view: 'cards', celebrations: true }

describe('needsOnboarding', () => {
  it('is false without a profile', () => expect(needsOnboarding(null, '/cosplays')).toBe(false))
  it('is false when onboarded', () => expect(needsOnboarding({ ...base, onboarded: true }, '/cosplays')).toBe(false))
  it('is false when onboarded is undefined (0004 not run)', () => expect(needsOnboarding({ ...base, onboarded: undefined } as unknown as Profile, '/cosplays')).toBe(false))
  it('is false on /welcome', () => {
    expect(needsOnboarding(base, '/welcome')).toBe(false)
    expect(needsOnboarding(base, '/welcome/')).toBe(false)
  })
  it('is true for a not-onboarded user elsewhere', () => {
    expect(needsOnboarding(base, '/cosplays')).toBe(true)
    expect(needsOnboarding(base, '/dashboard')).toBe(true)
  })
})
