'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { PreferencesForm, type PreferencesValues } from '@/components/settings/PreferencesForm'
import { signOut } from '../../(auth)/actions'

export function SettingsForm({ initial }: { initial: PreferencesValues }) {
  const router = useRouter()
  const { toast } = useToast()
  return (
    <>
      <PreferencesForm
        initial={initial}
        submitLabel="Save settings"
        onSaved={() => { toast({ title: 'Saved', emoji: '✨' }); router.push('/cosplays'); router.refresh() }}
      />
      <form action={signOut} className="sticker !transform-none p-5">
        <Button type="submit" variant="secondary">Sign out 👋</Button>
      </form>
    </>
  )
}
