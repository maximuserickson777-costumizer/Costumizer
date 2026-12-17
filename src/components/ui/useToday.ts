'use client'

import { useSyncExternalStore } from 'react'
import { todayLocal } from '@/lib/domain/progress'

const noop = () => () => {}

/** Today's local date (YYYY-MM-DD) on the client; null during SSR so the server's timezone never leaks into markup. */
export function useToday(): string | null {
  return useSyncExternalStore(noop, todayLocal, () => null)
}
