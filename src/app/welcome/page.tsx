import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/data/profile'
import { createClient } from '@/lib/supabase/server'
import { WelcomeForm } from './WelcomeForm'

export const dynamic = 'force-dynamic'

export default async function WelcomePage() {
  const sb = await createClient()
  const profile = await getProfile(sb)
  if (!profile.id) redirect('/login')
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-5 p-4 py-10">
      <div className="text-center">
        <p className="text-4xl" aria-hidden>✂️🧵✨</p>
        <h1 className="font-display mt-2 text-3xl font-semibold">Let&apos;s set up your sewing table ✂️</h1>
        <p className="mt-1">A few quick choices and you&apos;re ready to start your first build. You can change these any time in Settings.</p>
      </div>
      <WelcomeForm initial={{
        display_name: profile.display_name ?? '',
        currency: profile.currency || 'USD',
        default_view: profile.default_view ?? 'cards',
        celebrations: profile.celebrations ?? true,
      }} />
    </main>
  )
}
