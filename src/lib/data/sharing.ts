import type { SupabaseClient } from '@supabase/supabase-js'
import type { SharedCosplay, SharedEvent } from '@/lib/domain/types'

export function generateShareToken(): string {
  const bytes = new Uint8Array(12)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function getSharedCosplay(sb: SupabaseClient, token: string): Promise<SharedCosplay | null> {
  const { data, error } = await sb.rpc('get_shared_cosplay', { p_token: token })
  if (error || !data) return null
  return data as SharedCosplay
}

export async function getSharedEvent(sb: SupabaseClient, token: string): Promise<SharedEvent | null> {
  const { data, error } = await sb.rpc('get_shared_event', { p_token: token })
  if (error || !data) return null
  return data as SharedEvent
}
