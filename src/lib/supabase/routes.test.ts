import { describe, expect, it } from 'vitest'
import { authRedirectUrl, isAuthPath, isProtectedPath, safeNext } from './routes'

describe('routes', () => {
  it('detects protected paths', () => {
    expect(isProtectedPath('/dashboard')).toBe(true)
    expect(isProtectedPath('/cosplays/abc')).toBe(true)
    expect(isProtectedPath('/events')).toBe(true)
    expect(isProtectedPath('/settings')).toBe(true)
    expect(isProtectedPath('/welcome')).toBe(true)
    expect(isProtectedPath('/')).toBe(false)
    expect(isProtectedPath('/dashboardx')).toBe(false)
    expect(isProtectedPath('/login')).toBe(false)
  })
  it('detects auth paths', () => {
    expect(isAuthPath('/login')).toBe(true)
    expect(isAuthPath('/signup')).toBe(true)
    expect(isAuthPath('/dashboard')).toBe(false)
  })
  it('sanitises next', () => {
    expect(safeNext('/cosplays/1')).toBe('/cosplays/1')
    expect(safeNext('//evil.com')).toBe('/cosplays')
    expect(safeNext('https://evil.com')).toBe('/cosplays')
    expect(safeNext('/\t/evil.com')).toBe('/cosplays')
    expect(safeNext('/\n/evil.com')).toBe('/cosplays')
    expect(safeNext('/\r/evil.com')).toBe('/cosplays')
    expect(safeNext('/a\u0000b')).toBe('/cosplays')
    expect(safeNext(null)).toBe('/cosplays')
  })
  it('builds auth redirect urls without encoding the query into the path', () => {
    const u = authRedirectUrl('/cosplays?sort=name&q=a', 'http://localhost:3000/login')
    expect(u.pathname).toBe('/cosplays')
    expect(u.search).toBe('?sort=name&q=a')
    expect(authRedirectUrl('//evil.com', 'http://localhost:3000/login').href).toBe('http://localhost:3000/cosplays')
  })
})
