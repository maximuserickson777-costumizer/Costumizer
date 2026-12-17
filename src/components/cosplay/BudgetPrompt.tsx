'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'

export type BudgetPromptProps = {
  open: boolean
  character: string
  currency: string
  onSave: (amount: number) => Promise<void>
  onDismiss: () => void
}

export function BudgetPrompt({ open, character, currency, onSave, onDismiss }: BudgetPromptProps) {
  return (
    <Modal open={open} onClose={onDismiss} title={`Want to set a budget for ${character}? 💰`}>
      <BudgetPromptForm currency={currency} onSave={onSave} onDismiss={onDismiss} />
    </Modal>
  )
}

function BudgetPromptForm({ currency, onSave, onDismiss }: Pick<BudgetPromptProps, 'currency' | 'onSave' | 'onDismiss'>) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const n = Number(value)
    if (value.trim() === '' || !Number.isFinite(n) || n < 0) { setError('Enter an amount of 0 or more 💰'); return }
    setError(undefined)
    setSaving(true)
    try { await onSave(n) } catch { setError("Couldn't save that — try again"); setSaving(false) }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <p className="text-sm text-ink/70">A budget lets you see how much you&apos;ve spent. You can change it any time.</p>
      <Input label={`Budget (${currency})`} type="number" inputMode="decimal" min="0" step="0.01" value={value}
        onChange={(e) => setValue(e.target.value)} error={error} placeholder={`e.g. 150 ${currency}`} autoFocus />
      <div className="flex gap-3">
        <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save budget'}</Button>
        <Button variant="ghost" onClick={onDismiss} disabled={saving}>Not now</Button>
      </div>
    </form>
  )
}
