import type { SupabaseClient } from '@supabase/supabase-js'
import type { CosplayPhoto, ImageFrame, ItemPhoto } from '@/lib/domain/types'
import { buildRefPhotoPath, MAX_REF_PHOTOS, REF_PHOTOS_BUCKET, validateRefPhotoFile } from './photo-helpers'

export { MAX_REF_PHOTOS, MAX_REF_PHOTO_BYTES, validateRefPhotoFile, reorderPhotoList, photosLabel } from './photo-helpers'

export function refPhotoUrl(sb: SupabaseClient, path: string): string {
  return sb.storage.from(REF_PHOTOS_BUCKET).getPublicUrl(path).data.publicUrl
}

async function uploadRefFile(
  sb: SupabaseClient,
  userId: string,
  scope: 'cosplay' | 'item',
  ownerId: string,
  file: File,
): Promise<string> {
  const problem = validateRefPhotoFile(file)
  if (problem) throw new Error(problem)
  const path = buildRefPhotoPath(userId, scope, ownerId, file)
  const { error } = await sb.storage.from(REF_PHOTOS_BUCKET).upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  return path
}

export async function listCosplayPhotos(sb: SupabaseClient, cosplayId: string): Promise<CosplayPhoto[]> {
  const { data, error } = await sb
    .from('cosplay_photos')
    .select('*')
    .eq('cosplay_id', cosplayId)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as CosplayPhoto[]
}

export async function addCosplayPhoto(
  sb: SupabaseClient,
  cosplayId: string,
  file: File,
  position: number,
  currentCount: number,
): Promise<CosplayPhoto> {
  if (currentCount >= MAX_REF_PHOTOS) throw new Error(`Maximum of ${MAX_REF_PHOTOS} reference photos reached`)
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const storage_path = await uploadRefFile(sb, user.id, 'cosplay', cosplayId, file)
  const { data, error } = await sb
    .from('cosplay_photos')
    .insert({ user_id: user.id, cosplay_id: cosplayId, storage_path, position })
    .select()
    .single()
  if (error) {
    await sb.storage.from(REF_PHOTOS_BUCKET).remove([storage_path]).catch(() => undefined)
    throw error
  }
  return data as CosplayPhoto
}

export async function deleteCosplayPhoto(sb: SupabaseClient, photo: Pick<CosplayPhoto, 'id' | 'storage_path'>): Promise<void> {
  const { error } = await sb.from('cosplay_photos').delete().eq('id', photo.id)
  if (error) throw error
  await sb.storage.from(REF_PHOTOS_BUCKET).remove([photo.storage_path]).catch(() => undefined)
}

export async function reorderCosplayPhotos(sb: SupabaseClient, updates: { id: string; position: number }[]): Promise<void> {
  const results = await Promise.all(
    updates.map(({ id, position }) => sb.from('cosplay_photos').update({ position }).eq('id', id)),
  )
  const failed = results.find((r) => r.error)
  if (failed?.error) throw failed.error
}

export async function updateCosplayPhotoFrame(sb: SupabaseClient, id: string, frame: ImageFrame): Promise<CosplayPhoto> {
  const { data, error } = await sb.from('cosplay_photos').update({ frame }).eq('id', id).select().single()
  if (error) throw error
  return data as CosplayPhoto
}

export async function listItemPhotos(sb: SupabaseClient, itemIds: string[]): Promise<ItemPhoto[]> {
  if (itemIds.length === 0) return []
  const { data, error } = await sb
    .from('item_photos')
    .select('*')
    .in('item_id', itemIds)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as ItemPhoto[]
}

export async function addItemPhoto(
  sb: SupabaseClient,
  itemId: string,
  file: File,
  position: number,
  currentCount: number,
): Promise<ItemPhoto> {
  if (currentCount >= MAX_REF_PHOTOS) throw new Error(`Maximum of ${MAX_REF_PHOTOS} reference photos reached`)
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const storage_path = await uploadRefFile(sb, user.id, 'item', itemId, file)
  const { data, error } = await sb
    .from('item_photos')
    .insert({ user_id: user.id, item_id: itemId, storage_path, position })
    .select()
    .single()
  if (error) {
    await sb.storage.from(REF_PHOTOS_BUCKET).remove([storage_path]).catch(() => undefined)
    throw error
  }
  return data as ItemPhoto
}

export async function deleteItemPhoto(sb: SupabaseClient, photo: Pick<ItemPhoto, 'id' | 'storage_path'>): Promise<void> {
  const { error } = await sb.from('item_photos').delete().eq('id', photo.id)
  if (error) throw error
  await sb.storage.from(REF_PHOTOS_BUCKET).remove([photo.storage_path]).catch(() => undefined)
}

export async function reorderItemPhotos(sb: SupabaseClient, updates: { id: string; position: number }[]): Promise<void> {
  const results = await Promise.all(
    updates.map(({ id, position }) => sb.from('item_photos').update({ position }).eq('id', id)),
  )
  const failed = results.find((r) => r.error)
  if (failed?.error) throw failed.error
}

export async function updateItemPhotoFrame(sb: SupabaseClient, id: string, frame: ImageFrame): Promise<ItemPhoto> {
  const { data, error } = await sb.from('item_photos').update({ frame }).eq('id', id).select().single()
  if (error) throw error
  return data as ItemPhoto
}
