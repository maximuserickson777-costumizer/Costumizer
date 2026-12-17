'use client'

import { useRouter } from 'next/navigation'
import { PreferencesForm, type PreferencesValues } from '@/components/settings/PreferencesForm'

export function WelcomeForm({ initial }: { initial: PreferencesValues }) {
  const router = useRouter()
  return <PreferencesForm initial={initial} submitLabel="Start planning ✨" onSaved={() => { router.replace('/cosplays'); router.refresh() }} />
}
