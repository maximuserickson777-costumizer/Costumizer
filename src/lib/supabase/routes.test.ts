import { describe, expect, it } from 'vitest'
import { isAuthPath, isProtectedPath, safeNext } from './routes'

describe('routes', () => {
  it('detects protected paths', () => {
    expect(isProtectedPath('/dashboard')).toBe(true)
    expect(isProtectedPath('/cosplays/abc')).toBe(true)
    expect(isProtectedPath('/events')).toBe(true)
    expect(isProtectedPath('/settings')).toBe(true)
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
    expect(safeNext('//evil.com')).toBe('/dashboard')
    expect(safeNext('https://evil.com')).toBe('/dashboard')
    expect(safeNext('/\t/evil.com')).toBe('/dashboard')
    expect(safeNext('/\n/evil.com')).toBe('/dashboard')
    expect(safeNext('/\r/evil.com')).toBe('/dashboard')
    expect(safeNext('/a\u0000b')).toBe('/dashboard')
    expect(safeNext(null)).toBe('/dashboard')
  })
})
