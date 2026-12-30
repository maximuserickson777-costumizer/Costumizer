import { SettingsForm } from './SettingsForm'
import { getProfile } from '@/lib/data/profile'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function SettingsPage() {
  const sb = await createClient()
  const profile = await getProfile(sb).catch(() => null)
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="font-display text-3xl font-semibold">Settings ⚙️</h1>
      <SettingsForm
        initial={{
          display_name: profile?.display_name ?? '',
          currency: profile?.currency || 'USD',
          default_view: profile?.default_view ?? 'cards',
          celebrations: profile?.celebrations ?? true,
        }}
        initialMeasurements={profile?.measurements ?? null}
      />
    </div>
  )
}
