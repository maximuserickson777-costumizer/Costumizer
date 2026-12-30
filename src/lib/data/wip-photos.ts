import type { SupabaseClient } from '@supabase/supabase-js'
import type { ImageFrame, WipPhoto } from '@/lib/domain/types'
import { validateCoverFile } from './cosplay-helpers'

const REF_BUCKET = 'reference-photos'

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

export async function listWipPhotos(sb: SupabaseClient, cosplayId: string): Promise<WipPhoto[]> {
  const { data, error } = await sb
    .from('wip_photos')
    .select('*')
    .eq('cosplay_id', cosplayId)
    .order('taken_on', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as WipPhoto[]
}

export async function addWipPhoto(
  sb: SupabaseClient,
  input: {
    cosplay_id: string
    item_id: string | null
    file: File
    caption: string | null
    taken_on: string
    position: number
  },
): Promise<WipPhoto> {
  const problem = validateCoverFile(input.file)
  if (problem) throw new Error(problem)
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const ext = EXT[input.file.type] ?? 'jpg'
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  const path = `${user.id}/wip/${input.cosplay_id}/${id}.${ext}`
  const { error: upErr } = await sb.storage.from(REF_BUCKET).upload(path, input.file, {
    contentType: input.file.type,
    cacheControl: '3600',
  })
  if (upErr) throw upErr
  const { data, error } = await sb
    .from('wip_photos')
    .insert({
      user_id: user.id,
      cosplay_id: input.cosplay_id,
      item_id: input.item_id,
      storage_path: path,
      caption: input.caption,
      taken_on: input.taken_on,
      position: input.position,
    })
    .select()
    .single()
  if (error) {
    await sb.storage.from(REF_BUCKET).remove([path]).catch(() => undefined)
    throw error
  }
  return data as WipPhoto
}

export async function updateWipPhoto(
  sb: SupabaseClient,
  id: string,
  patch: { caption?: string | null; taken_on?: string; frame?: ImageFrame | null },
): Promise<WipPhoto> {
  const { data, error } = await sb.from('wip_photos').update(patch).eq('id', id).select().single()
  if (error) throw error
  return data as WipPhoto
}

export async function deleteWipPhoto(sb: SupabaseClient, photo: Pick<WipPhoto, 'id' | 'storage_path'>): Promise<void> {
  const { error } = await sb.from('wip_photos').delete().eq('id', photo.id)
  if (error) throw error
  await sb.storage.from(REF_BUCKET).remove([photo.storage_path]).catch(() => undefined)
}
