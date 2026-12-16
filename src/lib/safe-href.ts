/** Returns a normalized http(s) URL, or null if the value is empty/unsafe. Bare hosts get https://. */
export function safeHref(url: string | null | undefined): string | null {
  const v = url?.trim()
  if (!v) return null
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(v) && !/^[^/:]+:\d+(\/|$)/.test(v)
  const candidate = hasScheme ? v : `https://${v.replace(/^\/\//, '')}`
  try {
    const u = new URL(candidate)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
    if (!u.hostname) return null
    return u.href
  } catch { return null }
}
