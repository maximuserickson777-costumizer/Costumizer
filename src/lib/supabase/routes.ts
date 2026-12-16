export const PROTECTED_PREFIXES = ['/dashboard', '/cosplays', '/events', '/settings']
export const AUTH_PATHS = ['/login', '/signup']

function matches(pathname: string, base: string) {
  return pathname === base || pathname.startsWith(base + '/')
}

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((p) => matches(pathname, p))
}

export function isAuthPath(pathname: string): boolean {
  return AUTH_PATHS.some((p) => matches(pathname, p))
}

/** Only allow same-site relative redirects. */
export function safeNext(next: string | null | undefined, fallback = '/dashboard'): string {
  if (!next || /[\u0000-\u001f\u007f]/.test(next) || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback
  return next
}
