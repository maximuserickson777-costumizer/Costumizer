'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { requestPasswordReset } from '../actions'

export default function ForgotPasswordPage() {
  const [state, formAction, pending] = useActionState(requestPasswordReset, undefined)
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <p className="text-center text-4xl" aria-hidden>🔑</p>
        <h1 className="font-display mb-1 text-center text-3xl">Reset password</h1>
        <p className="mb-4 text-center text-sm text-ink/75">
          Enter your email and we&apos;ll send you a magic link to set a new password.
        </p>
        <form action={formAction} className="flex flex-col gap-3">
          <Input label="Email" name="email" type="email" required autoComplete="email" />
          {state?.error && <p role="alert" className="rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
          {state?.message && <p role="status" className="rounded-2xl bg-mint/30 px-3 py-2 text-sm">{state.message}</p>}
          <Button type="submit" disabled={pending}>{pending ? 'Sending…' : 'Send reset link ✉️'}</Button>
        </form>
        <p className="mt-4 text-center text-sm">
          <Link className="font-semibold underline" href="/login">← Back to log in</Link>
        </p>
      </Card>
    </main>
  )
}
