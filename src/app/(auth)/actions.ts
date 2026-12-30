'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { safeNext } from '@/lib/supabase/routes'

export type AuthState = { error?: string; message?: string } | undefined

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  const display_name = String(formData.get('display_name') ?? '').trim()
  if (!email) return { error: 'Please enter your email.' }
  if (password.length < 8) return { error: 'Password must be at least 8 characters.' }

  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const proto = h.get('x-forwarded-proto') ?? (host?.startsWith('localhost') ? 'http' : 'https')
  const emailRedirectTo = host ? `${proto}://${host}/auth/callback` : undefined

  const sb = await createClient()
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { display_name }, emailRedirectTo } })
  if (error) return { error: error.message }
  if (data.session) redirect('/welcome')
  return { message: 'Check your email ✉️' }
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  const next = safeNext(String(formData.get('next') ?? ''), '/cosplays')
  if (!email || !password) return { error: 'Please enter your email and password.' }

  const sb = await createClient()
  const { error } = await sb.auth.signInWithPassword({ email, password })
  if (error) return { error: error.message }
  redirect(next)
}

export async function signOut() {
  const sb = await createClient()
  await sb.auth.signOut()
  redirect('/login')
}

export async function requestPasswordReset(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get('email') ?? '').trim()
  if (!email) return { error: 'Please enter your email address.' }

  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const proto = h.get('x-forwarded-proto') ?? (host?.startsWith('localhost') ? 'http' : 'https')
  const redirectTo = host ? `${proto}://${host}/auth/callback?next=/reset-password` : undefined

  const sb = await createClient()
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo })
  if (error) return { error: error.message }
  return { message: 'If an account matches that email, a reset link is on the way ✉️' }
}

export async function updatePassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const password = String(formData.get('password') ?? '')
  if (password.length < 8) return { error: 'Password must be at least 8 characters.' }

  const sb = await createClient()
  const { error } = await sb.auth.updateUser({ password })
  if (error) return { error: error.message }
  redirect('/cosplays')
}
