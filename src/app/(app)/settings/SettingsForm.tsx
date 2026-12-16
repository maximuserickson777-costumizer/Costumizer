'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { updateProfile } from '@/lib/data/profile'
import { createClient } from '@/lib/supabase/client'
import { signOut } from '../../(auth)/actions'

const CURRENCIES = ['USD', 'CAD', 'EUR', 'GBP', 'AUD', 'JPY', 'NZD', 'MXN']

export function SettingsForm({ initialName, initialCurrency }: { initialName: string; initialCurrency: string }) {
  const sb = useMemo(() => createClient(), [])
  const router = useRouter()
  const { toast } = useToast()
  const [name, setName] = useState(initialName)
  const [currency, setCurrency] = useState(CURRENCIES.includes(initialCurrency) ? initialCurrency : 'USD')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true); setError(null)
    try {
      await updateProfile(sb, { display_name: name.trim() || null, currency })
      toast({ title: 'Settings saved!', emoji: '💾' })
      router.refresh()
    } catch {
      setError("Couldn't save your settings. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <form onSubmit={save} className="sticker !transform-none flex flex-col gap-4 p-5">
        <Input label="Display name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        <div className="flex flex-col gap-1">
          <label htmlFor="currency" className="text-sm font-semibold">Currency</label>
          <select id="currency" value={currency} onChange={(e) => setCurrency(e.target.value)} className="rounded-xl border-2 border-ink/20 bg-white px-3 py-2">
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</Button>
      </form>
      <form action={signOut} className="sticker !transform-none p-5">
        <Button type="submit" variant="secondary">Sign out 👋</Button>
      </form>
    </>
  )
}
