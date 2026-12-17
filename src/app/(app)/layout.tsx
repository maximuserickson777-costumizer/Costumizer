import Link from 'next/link'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { LayoutDashboard, Shirt, CalendarHeart, Settings, LogOut } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getProfile } from '@/lib/data/profile'
import { getUserStats } from '@/lib/data/stats'
import { computeXp, levelFor } from '@/lib/domain/gamification'
import { signOut } from '../(auth)/actions'
import { ToastProvider } from '@/components/ui/Toast'
import { Tooltip } from '@/components/ui/Tooltip'
import { needsOnboarding } from '@/lib/domain/onboarding'
import { CelebrationProvider } from '@/components/fun/CelebrationProvider'

const NAV = [
  { href: '/cosplays', label: 'Cosplays', Icon: Shirt },
  { href: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { href: '/events', label: 'Events', Icon: CalendarHeart },
  { href: '/settings', label: 'Settings', Icon: Settings },
]

export default async function AppLayout({ children }: { children: ReactNode }) {
  const sb = await createClient()
  const [profile, stats] = await Promise.all([getProfile(sb), getUserStats(sb)])
  // Defensive: /welcome lives outside the (app) group, so this guard never runs there; kept as a safeguard.
  const pathname = (await headers()).get('x-pathname') ?? '/cosplays'
  if (needsOnboarding(profile, pathname)) redirect('/welcome')
  const lvl = levelFor(computeXp(stats))

  return (
    <ToastProvider>
      <CelebrationProvider initialStats={stats} celebrations={profile.celebrations}>
      <header className="sticky top-0 z-40 border-b-2 border-ink/10 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <Link href="/cosplays" className="font-display text-xl font-bold">Cosplanner ✨</Link>
          <nav aria-label="Main" className="ml-4 hidden gap-1 md:flex">
            {NAV.map(({ href, label }) => (
              <Link key={href} href={href} className="rounded-full px-3 py-1.5 font-display hover:bg-lilac/30">{label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Tooltip label={`${lvl.xp} XP${lvl.nextMin ? ` · next level at ${lvl.nextMin}` : ''}`}>
              <span tabIndex={0} className="rounded-full bg-butter px-3 py-1 text-sm font-semibold">
                {lvl.emoji} Lv {lvl.level} · {lvl.title}
              </span>
            </Tooltip>
            {profile.display_name && <span className="hidden text-sm sm:inline">{profile.display_name}</span>}
            <form action={signOut}>
              <button type="submit" className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold hover:bg-lilac/30 focus-visible:outline-2 focus-visible:outline-ink">
                <LogOut size={16} aria-hidden /> <span className="hidden sm:inline">Sign out</span><span className="sr-only sm:hidden">Sign out</span>
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 md:pb-10">{children}</div>
      <nav aria-label="Mobile" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t-2 border-ink/10 bg-white/95 md:hidden">
        {NAV.map(({ href, label, Icon }) => (
          <Link key={href} href={href} className="flex flex-col items-center gap-0.5 py-2 text-xs font-semibold">
            <Icon size={20} aria-hidden />{label}
          </Link>
        ))}
      </nav>
      </CelebrationProvider>
    </ToastProvider>
  )
}
