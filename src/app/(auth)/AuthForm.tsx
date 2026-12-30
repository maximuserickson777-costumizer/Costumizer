'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import type { AuthState } from './actions'

type Props = {
  mode: 'login' | 'signup'
  action: (prev: AuthState, formData: FormData) => Promise<AuthState>
  next?: string
  notice?: string
}

export function AuthForm({ mode, action, next, notice }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined)
  const login = mode === 'login'
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <p className="text-center text-4xl" aria-hidden>{login ? '🧵' : '🪄'}</p>
        <h1 className="font-display mb-1 text-center text-3xl">{login ? 'Welcome back!' : 'Join Costumizer ✨'}</h1>
        <p className="mb-4 text-center text-sm">{login ? 'Your costumes missed you.' : 'Let’s start stitching your next big build.'}</p>
        <form action={formAction} className="flex flex-col gap-3">
          {next && <input type="hidden" name="next" value={next} />}
          {!login && <Input label="Display name" name="display_name" autoComplete="nickname" />}
          <Input label="Email" name="email" type="email" required autoComplete="email" />
          <Input label="Password" name="password" type="password" required minLength={login ? undefined : 8} autoComplete={login ? 'current-password' : 'new-password'} />
          {notice && !state && <p role="alert" className="rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">{notice}</p>}
          {state?.error && <p role="alert" className="rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
          {state?.message && <p role="status" className="rounded-2xl bg-mint/30 px-3 py-2 text-sm">{state.message}</p>}
          <Button type="submit" disabled={pending}>{pending ? 'One sec…' : login ? 'Log in' : 'Create account'}</Button>
        </form>
        <p className="mt-4 text-center text-sm">
          {login ? (
            <>
              <Link className="block mb-2 text-xs text-ink/70 underline" href="/forgot-password">Forgot your password?</Link>
              New here? <Link className="font-semibold underline" href="/signup">Sign up</Link>
            </>
          ) : (
            <>Already have an account? <Link className="font-semibold underline" href="/login">Log in</Link></>
          )}
        </p>
      </Card>
    </main>
  )
}
