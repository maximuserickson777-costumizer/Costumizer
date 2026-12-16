import type { SupabaseClient } from '@supabase/supabase-js'
import { buildCoverPath, validateCoverFile } from './cosplay-helpers'

const BUCKET = 'cosplay-covers'

export async function uploadCover(sb: SupabaseClient, userId: string, cosplayId: string, file: File): Promise<string> {
  const problem = validateCoverFile(file)
  if (problem) throw new Error(problem)

  const { data: existing } = await sb.from('cosplays').select('cover_image_path').eq('id', cosplayId).maybeSingle()
  const previous = (existing as { cover_image_path: string | null } | null)?.cover_image_path ?? null

  const path = buildCoverPath(userId, cosplayId, file)
  const { error } = await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error

  if (previous && previous !== path) {
    // Best effort: a leftover old file isn't worth failing the upload for.
    await sb.storage.from(BUCKET).remove([previous]).catch(() => undefined)
  }
  return path
}

export function coverUrl(sb: SupabaseClient, path: string | null): string | null {
  if (!path) return null
  return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}
