/** True when a Supabase/PostgREST error means a table/column is missing (a migration hasn't been run). */
export function isMissingSchemaError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false
  const e = err as { code?: unknown; message?: unknown }
  if (typeof e.code === 'string' && ['PGRST205', '42P01', 'PGRST204', '42703'].includes(e.code)) return true
  return typeof e.message === 'string' && /does not exist|schema cache/i.test(e.message)
}
