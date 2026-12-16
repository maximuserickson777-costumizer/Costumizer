import { describe, expect, it } from 'vitest'
import { safeHref } from './safe-href'

describe('safeHref', () => {
  it('rejects unsafe/empty', () => {
    for (const v of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', '  javascript:alert(1)', 'data:text/html,<b>x</b>', '', null, undefined, '   ']) {
      expect(safeHref(v)).toBeNull()
    }
  })
  it('keeps http(s)', () => {
    expect(safeHref('https://etsy.com/x')).toBe('https://etsy.com/x')
    expect(safeHref('http://a.b')).toBe('http://a.b/')
  })
  it('adds https to bare hosts', () => {
    expect(safeHref('etsy.com/x')).toBe('https://etsy.com/x')
    expect(safeHref('localhost:3000/a')).toBe('https://localhost:3000/a')
  })
})
