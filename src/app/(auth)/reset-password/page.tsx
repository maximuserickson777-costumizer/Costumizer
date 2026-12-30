'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { updatePassword } from '../actions'

export default function ResetPasswordPage() {
  const [state, formAction, pending] = useActionState(updatePassword, undefined)
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <p className="text-center text-4xl" aria-hidden>🪄</p>
        <h1 className="font-display mb-1 text-center text-3xl">Pick a new password</h1>
        <p className="mb-4 text-center text-sm text-ink/75">Choose a fresh password (at least 8 characters).</p>
        <form action={formAction} className="flex flex-col gap-3">
          <Input label="New password" name="password" type="password" required minLength={8} autoComplete="new-password" />
          {state?.error && <p role="alert" className="rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
          <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save new password ✨'}</Button>
        </form>
      </Card>
    </main>
  )
}
