import { describe, expect, it } from 'vitest'
import {
  buildRefPhotoPath, MAX_REF_PHOTO_BYTES, MAX_REF_PHOTOS, photosLabel, reorderPhotoList, validateRefPhotoFile,
} from './photo-helpers'

describe('photo-helpers', () => {
  it('validates type and 10 MB size limit', () => {
    expect(MAX_REF_PHOTOS).toBe(8)
    expect(MAX_REF_PHOTO_BYTES).toBe(10 * 1024 * 1024)
    expect(validateRefPhotoFile({ type: 'image/jpeg', size: 500 })).toBeNull()
    expect(validateRefPhotoFile({ type: 'image/webp', size: MAX_REF_PHOTO_BYTES })).toBeNull()
    expect(validateRefPhotoFile({ type: 'image/png', size: MAX_REF_PHOTO_BYTES + 1 })).toMatch(/10 MB/)
    expect(validateRefPhotoFile({ type: 'application/pdf', size: 100 })).toMatch(/JPG/)
  })

  it('builds user-scoped storage paths', () => {
    expect(buildRefPhotoPath('u1', 'cosplay', 'c1', { name: 'ref.PNG', type: 'image/png' }, 'abc')).toBe('u1/cosplay/c1/abc.png')
    expect(buildRefPhotoPath('u1', 'item', 'i1', { name: 'ref.webp', type: 'image/webp' }, 'xyz')).toBe('u1/item/i1/xyz.webp')
  })

  it('reorders photos and returns minimal updates', () => {
    const photos = [
      { id: 'a', position: 0 },
      { id: 'b', position: 1 },
      { id: 'c', position: 2 },
    ]
    expect(reorderPhotoList(photos, 'a', 'a')).toBeNull()
    expect(reorderPhotoList(photos, 'missing', 'a')).toBeNull()
    const res = reorderPhotoList(photos, 'c', 'a')
    expect(res?.next.map((p) => [p.id, p.position])).toEqual([['c', 0], ['a', 1], ['b', 2]])
    expect(res?.updates).toEqual([{ id: 'c', position: 0 }, { id: 'a', position: 1 }, { id: 'b', position: 2 }])
  })

  it('formats photosLabel', () => {
    expect(photosLabel(0)).toBe('Reference photos')
    expect(photosLabel(3)).toBe('Reference photos (3/8)')
  })
})
