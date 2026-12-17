'use client'

import { useRouter } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useToast } from '@/components/ui/Toast'
import { getUserStats } from '@/lib/data/stats'
import { computeXp, newlyEarned } from '@/lib/domain/gamification'
import type { UserStats } from '@/lib/domain/types'
import { createClient } from '@/lib/supabase/client'
import { celebrate, setCelebrationsEnabled } from './celebrate'

type Celebrate = { afterChange: () => Promise<void> }
const CelebrationContext = createContext<Celebrate>({ afterChange: async () => {} })

export function useCelebrate(): Celebrate {
  return useContext(CelebrationContext)
}

/** Must be mounted inside ToastProvider. Re-reads stats after a change and toasts level-ups and new badges. */
export function CelebrationProvider({ initialStats, celebrations = true, children }: { initialStats: UserStats; celebrations?: boolean; children: ReactNode }) {
  const { toast } = useToast()
  const router = useRouter()
  useEffect(() => { setCelebrationsEnabled(celebrations) }, [celebrations])
  const last = useRef<UserStats>(initialStats)
  const chain = useRef<Promise<void>>(Promise.resolve())

  const run = useCallback(async () => {
    try {
      const after = await getUserStats(createClient())
      const { badges, levelUp } = newlyEarned(last.current, after)
      const xpChanged = computeXp(after) !== computeXp(last.current)
      last.current = after
      if (xpChanged) router.refresh() // keep the server-rendered header level chip in sync
      if (levelUp) {
        toast({ title: `Level up! ${levelUp.title}`, emoji: levelUp.emoji })
        void celebrate('big')
      }
      for (const b of badges) toast({ title: `Badge unlocked: ${b.name}`, emoji: b.emoji })
    } catch {
      /* celebrations are a bonus — never break the action that triggered them */
    }
  }, [toast, router])

  const afterChange = useCallback(() => {
    chain.current = chain.current.then(run)
    return chain.current
  }, [run])

  const value = useMemo(() => ({ afterChange }), [afterChange])
  return <CelebrationContext.Provider value={value}>{children}</CelebrationContext.Provider>
}
