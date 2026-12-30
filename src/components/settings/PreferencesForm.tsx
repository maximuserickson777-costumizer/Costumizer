'use client'

import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { isMissingSchemaError } from '@/lib/data/errors'
import { updateProfile } from '@/lib/data/profile'
import { createClient } from '@/lib/supabase/client'

export const VIEW_KEY = 'cosplanner.view'
export const CURRENCIES = ['USD', 'CAD', 'EUR', 'GBP', 'AUD', 'JPY', 'NZD', 'MXN']

export interface PreferencesValues {
  display_name: string
  currency: string
  default_view: 'cards' | 'bubbles' | 'list'
  celebrations: boolean
}

/** Shared by the first-run /welcome setup and Settings. Saves to the profile (and marks onboarded). */
export function PreferencesForm({ initial, submitLabel, onSaved }: { initial: PreferencesValues; submitLabel: string; onSaved: () => void }) {
  const sb = useMemo(() => createClient(), [])
  const [name, setName] = useState(initial.display_name)
  const [currency, setCurrency] = useState(CURRENCIES.includes(initial.currency) ? initial.currency : 'USD')
  const [view, setView] = useState(initial.default_view)
  const [celebrations, setCelebrations] = useState(initial.celebrations)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true); setError(null)
    try {
      await updateProfile(sb, { display_name: name.trim() || null, currency, default_view: view, celebrations, onboarded: true })
      try { localStorage.setItem(VIEW_KEY, view) } catch { /* private mode */ }
      onSaved()
    } catch (err) {
      const missingColumn = isMissingSchemaError(err) || /column/i.test((err as { message?: string } | null)?.message ?? '')
      setError(missingColumn
        ? "Couldn't save — has 0004_preferences.sql been run in the Supabase SQL editor?"
        : "Couldn't save your preferences. Please try again.")
      setSaving(false)
    }
  }

  const choice = (active: boolean) =>
    `flex-1 rounded-xl border-2 px-3 py-2 text-center font-semibold ${active ? 'border-ink bg-lilac/40' : 'border-ink/20 bg-white'}`

  return (
    <form onSubmit={save} className="sticker !transform-none flex flex-col gap-4 p-5">
      <Input label="Display name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
      <div className="flex flex-col gap-1">
        <label htmlFor="currency" className="text-sm font-semibold">Currency</label>
        <select id="currency" value={currency} onChange={(e) => setCurrency(e.target.value)} className="rounded-xl border-2 border-ink/20 bg-white px-3 py-2">
          {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <fieldset className="flex flex-col gap-1">
        <legend className="text-sm font-semibold">How should your cosplays look?</legend>
        <div className="flex gap-2">
          <label className={choice(view === 'cards')}>
            <input type="radio" name="view" className="sr-only" checked={view === 'cards'} onChange={() => setView('cards')} />🃏 Cards
          </label>
          <label className={choice(view === 'bubbles')}>
            <input type="radio" name="view" className="sr-only" checked={view === 'bubbles'} onChange={() => setView('bubbles')} />🫧 Icons
          </label>
          <label className={choice(view === 'list')}>
            <input type="radio" name="view" className="sr-only" checked={view === 'list'} onChange={() => setView('list')} />📋 List
          </label>
        </div>
      </fieldset>
      <label className="flex items-center gap-3 text-sm font-semibold">
        <input type="checkbox" className="h-5 w-5" checked={celebrations} onChange={(e) => setCelebrations(e.target.checked)} />
        Confetti celebrations 🎉
      </label>
      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      <Button type="submit" disabled={saving}>{saving ? 'Saving…' : submitLabel}</Button>
    </form>
  )
}
