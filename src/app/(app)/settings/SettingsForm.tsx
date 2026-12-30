'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { DataExportCard } from '@/components/settings/DataExportCard'
import { MeasurementsCard } from '@/components/settings/MeasurementsCard'
import { PreferencesForm, type PreferencesValues } from '@/components/settings/PreferencesForm'
import type { Measurements } from '@/lib/domain/types'
import { signOut } from '../../(auth)/actions'

export function SettingsForm({ initial, initialMeasurements }: { initial: PreferencesValues; initialMeasurements: Measurements | null }) {
  const router = useRouter()
  const { toast } = useToast()
  return (
    <>
      <PreferencesForm
        initial={initial}
        submitLabel="Save settings"
        onSaved={() => { toast({ title: 'Saved', emoji: '✨' }); router.push('/cosplays'); router.refresh() }}
      />
      <MeasurementsCard initial={initialMeasurements} />
      <DataExportCard />
      <form action={signOut} className="sticker !transform-none p-5">
        <Button type="submit" variant="secondary">Sign out 👋</Button>
      </form>
    </>
  )
}
