import Link from 'next/link'
import { CosplayForm } from '@/components/cosplay/CosplayForm'
import { getProfile } from '@/lib/data/profile'
import { createClient } from '@/lib/supabase/server'

export default async function NewCosplayPage() {
  const sb = await createClient()
  const profile = await getProfile(sb)
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Link href="/cosplays" className="text-sm font-semibold underline">← Back to cosplays</Link>
      <h1 className="font-display text-3xl">Start a new cosplay 🪄</h1>
      <CosplayForm currency={profile.currency} />
    </div>
  )
}
