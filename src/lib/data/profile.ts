import type { SupabaseClient } from '@supabase/supabase-js'
import type { Profile } from '@/lib/domain/types'

const FALLBACK: Profile = {
  id: '',
  display_name: null,
  avatar_url: null,
  currency: 'USD',
  created_at: null,
  onboarded: true,
  default_view: 'cards',
  celebrations: true,
  measurements: null,
  theme: 'light',
}

export async function getProfile(sb: SupabaseClient): Promise<Profile> {
  try {
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return FALLBACK
    const { data, error } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle()
    if (error || !data) return { ...FALLBACK, id: user.id }
    return data as Profile
  } catch {
    return FALLBACK
  }
}

export async function updateProfile(
  sb: SupabaseClient,
  patch: Partial<Pick<Profile, 'display_name' | 'currency' | 'onboarded' | 'default_view' | 'celebrations' | 'measurements' | 'theme'>>,
) {
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const { data, error } = await sb.from('profiles').update(patch).eq('id', user.id).select().single()
  if (error) throw error
  return data as Profile
}
