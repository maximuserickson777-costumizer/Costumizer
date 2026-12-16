import { AuthForm } from '../AuthForm'
import { signIn } from '../actions'
import { safeNext } from '@/lib/supabase/routes'

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  return <AuthForm mode="login" action={signIn} next={safeNext(next)} />
}
