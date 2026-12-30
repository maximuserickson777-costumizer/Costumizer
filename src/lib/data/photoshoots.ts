import type { SupabaseClient } from '@supabase/supabase-js'
import { MAX_SHOOT_PHOTOS } from '@/lib/domain/photoshoots'
import type { ImageFrame, Photoshoot, PhotoshootPhoto, PhotoshootStatus, PhotoshootWithPhotos } from '@/lib/domain/types'
import { validateCoverFile } from './cosplay-helpers'
import { isMissingSchemaError } from './errors'

const BUCKET = 'reference-photos'
const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

export type PhotoshootInput = {
  title: string
  cosplay_id: string | null
  location: string | null
  shoot_date: string | null
  photographer: string | null
  notes: string | null
  status?: PhotoshootStatus
}

type RawRow = Photoshoot & {
  photoshoot_photos?: PhotoshootPhoto[] | null
  cosplays?: { character_name: string; series: string | null } | null
}

function hydrate(row: RawRow): PhotoshootWithPhotos {
  const { photoshoot_photos, cosplays, ...rest } = row
  const photos = [...(photoshoot_photos ?? [])].sort(
    (a, b) => a.position - b.position || (a.created_at ?? '').localeCompare(b.created_at ?? ''),
  )
  return {
    ...rest,
    photos,
    cosplay_name: cosplays?.character_name ?? null,
    cosplay_series: cosplays?.series ?? null,
  }
}

export async function listPhotoshoots(sb: SupabaseClient): Promise<PhotoshootWithPhotos[]> {
  const { data, error } = await sb
    .from('photoshoots')
    .select('*, photoshoot_photos(*), cosplays(character_name, series)')
    .order('shoot_date', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
  if (error) throw error
  return ((data ?? []) as unknown as RawRow[]).map(hydrate)
}

export async function listCosplayPhotoshoots(sb: SupabaseClient, cosplayId: string): Promise<PhotoshootWithPhotos[]> {
  const { data, error } = await sb
    .from('photoshoots')
    .select('*, photoshoot_photos(*)')
    .eq('cosplay_id', cosplayId)
    .order('shoot_date', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
  if (error) throw error
  return ((data ?? []) as unknown as RawRow[]).map(hydrate)
}

export async function getPhotoshoot(sb: SupabaseClient, id: string): Promise<PhotoshootWithPhotos | null> {
  const { data, error } = await sb
    .from('photoshoots')
    .select('*, photoshoot_photos(*), cosplays(character_name, series)')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data ? hydrate(data as unknown as RawRow) : null
}

export async function createPhotoshoot(sb: SupabaseClient, input: PhotoshootInput): Promise<Photoshoot> {
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const { data, error } = await sb.from('photoshoots').insert({ ...input, user_id: user.id }).select().single()
  if (!error) return data as Photoshoot
  if (!isMissingSchemaError(error)) throw error
  // Graceful fallback if migration 0013 (status) isn't applied yet
  const rest = { ...input }
  delete rest.status
  const fb = await sb.from('photoshoots').insert({ ...rest, user_id: user.id }).select().single()
  if (fb.error) throw fb.error
  return fb.data as Photoshoot
}

export async function updatePhotoshoot(sb: SupabaseClient, id: string, patch: Partial<PhotoshootInput>): Promise<Photoshoot> {
  const { data, error } = await sb.from('photoshoots').update(patch).eq('id', id).select().single()
  if (!error) return data as Photoshoot
  if (!isMissingSchemaError(error)) throw error
  const rest = { ...patch }
  delete rest.status
  const fb = await sb.from('photoshoots').update(rest).eq('id', id).select().single()
  if (fb.error) throw fb.error
  return fb.data as Photoshoot
}

export async function deletePhotoshoot(sb: SupabaseClient, shoot: Pick<PhotoshootWithPhotos, 'id' | 'photos'>): Promise<void> {
  const paths = shoot.photos.map((p) => p.storage_path)
  const { error } = await sb.from('photoshoots').delete().eq('id', shoot.id)
  if (error) throw error
  if (paths.length) {
    await sb.storage.from(BUCKET).remove(paths).catch(() => undefined)
  }
}

export async function addPhotoshootPhoto(
  sb: SupabaseClient,
  photoshootId: string,
  file: File,
  position: number,
  currentCount: number,
): Promise<PhotoshootPhoto> {
  if (currentCount >= MAX_SHOOT_PHOTOS) {
    throw new Error(`A photoshoot can have up to ${MAX_SHOOT_PHOTOS} photos`)
  }
  const problem = validateCoverFile(file)
  if (problem) throw new Error(problem)
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Not signed in')
  const ext = EXT[file.type] ?? 'jpg'
  const uid = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  const path = `${user.id}/shoots/${photoshootId}/${uid}.${ext}`
  const { error: upErr } = await sb.storage.from(BUCKET).upload(path, file, {
    contentType: file.type,
    cacheControl: '3600',
  })
  if (upErr) throw upErr
  const { data, error } = await sb
    .from('photoshoot_photos')
    .insert({ user_id: user.id, photoshoot_id: photoshootId, storage_path: path, position })
    .select()
    .single()
  if (error) {
    await sb.storage.from(BUCKET).remove([path]).catch(() => undefined)
    throw error
  }
  return data as PhotoshootPhoto
}

export async function deletePhotoshootPhoto(sb: SupabaseClient, photo: Pick<PhotoshootPhoto, 'id' | 'storage_path'>): Promise<void> {
  const { error } = await sb.from('photoshoot_photos').delete().eq('id', photo.id)
  if (error) throw error
  await sb.storage.from(BUCKET).remove([photo.storage_path]).catch(() => undefined)
}

export async function setCoverPhotoshootPhoto(
  sb: SupabaseClient,
  photos: PhotoshootPhoto[],
  targetId: string,
): Promise<PhotoshootPhoto[]> {
  const target = photos.find((p) => p.id === targetId)
  if (!target) return photos
  const ordered = [target, ...photos.filter((p) => p.id !== targetId)].map((p, idx) => ({ ...p, position: idx }))
  const results = await Promise.all(
    ordered.map((p) => sb.from('photoshoot_photos').update({ position: p.position }).eq('id', p.id)),
  )
  const failed = results.find((r) => r.error)
  if (failed?.error) throw failed.error
  return ordered
}

export async function reorderPhotoshootPhotos(
  sb: SupabaseClient,
  updates: { id: string; position: number }[],
): Promise<void> {
  const results = await Promise.all(
    updates.map(({ id, position }) => sb.from('photoshoot_photos').update({ position }).eq('id', id)),
  )
  const failed = results.find((r) => r.error)
  if (failed?.error) throw failed.error
}

export async function updatePhotoshootPhotoFrame(
  sb: SupabaseClient,
  id: string,
  frame: ImageFrame,
): Promise<PhotoshootPhoto> {
  const { data, error } = await sb.from('photoshoot_photos').update({ frame }).eq('id', id).select().single()
  if (error) throw error
  return data as PhotoshootPhoto
}
