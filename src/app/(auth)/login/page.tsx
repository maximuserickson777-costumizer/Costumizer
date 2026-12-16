import { AuthForm } from '../AuthForm'
import { signIn } from '../actions'
import { safeNext } from '@/lib/supabase/routes'

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams
  const notice = error === 'callback' ? 'That sign-in link didn’t work — try logging in again 🙈' : undefined
  return <AuthForm mode="login" action={signIn} next={safeNext(next)} notice={notice} />
}
