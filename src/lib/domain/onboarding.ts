import type { Profile } from './types'

/** True when a signed-in user who hasn't done the quick setup should be sent to /welcome. */
export function needsOnboarding(profile: Profile | null, pathname: string): boolean {
  // Only an explicit `false` counts: `undefined` means migration 0004 hasn't been run yet.
  if (!profile || profile.onboarded !== false) return false
  if (pathname === '/welcome' || pathname.startsWith('/welcome/')) return false
  return true
}
