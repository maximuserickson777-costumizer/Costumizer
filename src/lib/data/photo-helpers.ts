import { COVER_TYPES, coverExtension, MAX_COVER_BYTES } from './cosplay-helpers'

export const MAX_REF_PHOTOS = 8
export const MAX_REF_PHOTO_BYTES = MAX_COVER_BYTES
export const REF_PHOTO_TYPES = COVER_TYPES
export const REF_PHOTOS_BUCKET = 'reference-photos'

export function validateRefPhotoFile(file: { type: string; size: number }): string | null {
  if (!REF_PHOTO_TYPES.includes(file.type)) return 'Please choose a JPG, PNG, WebP or GIF image'
  if (file.size > MAX_REF_PHOTO_BYTES) return 'That photo is over 10 MB — try a smaller one'
  return null
}

export function buildRefPhotoPath(
  userId: string,
  scope: 'cosplay' | 'item',
  ownerId: string,
  file: { name: string; type: string },
  uid: string = crypto.randomUUID(),
): string {
  return `${userId}/${scope}/${ownerId}/${uid}.${coverExtension(file)}`
}

export function reorderPhotoList<T extends { id: string; position: number }>(
  photos: T[],
  activeId: string,
  overId: string,
): { next: T[]; updates: { id: string; position: number }[] } | null {
  if (activeId === overId) return null
  const from = photos.findIndex((p) => p.id === activeId)
  const to = photos.findIndex((p) => p.id === overId)
  if (from === -1 || to === -1) return null
  const copy = [...photos]
  const [moved] = copy.splice(from, 1)
  copy.splice(to, 0, moved)
  const next = copy.map((p, i) => ({ ...p, position: i }))
  const updates = next
    .filter((p, i) => photos[i]?.id !== p.id || photos[i]?.position !== p.position)
    .map((p) => ({ id: p.id, position: p.position }))
  return updates.length ? { next, updates } : null
}

export function photosLabel(count: number, max = MAX_REF_PHOTOS): string {
  return count > 0 ? `Reference photos (${count}/${max})` : 'Reference photos'
}
