import { describe, it, expect, vi } from 'vitest'
import { fetchPage } from './fetch-page'

const lookupPublic = async () => [{ address: '93.184.216.34', family: 4 }]
const html = (body: string, init?: ResponseInit) => new Response(body, { status: 200, ...init })

describe('fetchPage', () => {
  it('returns html', async () => {
    const f = vi.fn(async () => html('<p>hi</p>'))
    const r = await fetchPage(new URL('https://a.example.com/x'), { fetchFn: f as never, lookup: lookupPublic as never })
    expect(r).toMatchObject({ ok: true, html: '<p>hi</p>' })
  })
  it('rejects hosts resolving to private addresses', async () => {
    const f = vi.fn()
    const r = await fetchPage(new URL('http://127.0.0.1.nip.io/'), {
      fetchFn: f as never, lookup: (async () => [{ address: '127.0.0.1', family: 4 }]) as never,
    })
    expect(r).toEqual({ ok: false, reason: 'invalid_url' })
    expect(f).not.toHaveBeenCalled()
  })
  it('re-validates redirects', async () => {
    const f = vi.fn(async () => new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest' } }))
    const r = await fetchPage(new URL('https://a.example.com/x'), { fetchFn: f as never, lookup: lookupPublic as never })
    expect(r).toEqual({ ok: false, reason: 'invalid_url' })
    expect(f).toHaveBeenCalledTimes(1)
  })
  it('follows safe redirects up to 3', async () => {
    let n = 0
    const f = vi.fn(async () => (n++ < 3 ? new Response(null, { status: 301, headers: { location: `/r${n}` } }) : html('ok')))
    const r = await fetchPage(new URL('https://a.example.com/x'), { fetchFn: f as never, lookup: lookupPublic as never })
    expect(r).toMatchObject({ ok: true, html: 'ok' })
    n = -10
    const r2 = await fetchPage(new URL('https://a.example.com/x'), { fetchFn: f as never, lookup: lookupPublic as never })
    expect(r2).toEqual({ ok: false, reason: 'fetch_failed' })
  })
  it('truncates at 3MB', async () => {
    const big = 'a'.repeat(4 * 1024 * 1024)
    const r = await fetchPage(new URL('https://a.example.com/'), { fetchFn: (async () => html(big)) as never, lookup: lookupPublic as never })
    expect(r.ok && r.html.length).toBe(3 * 1024 * 1024)
  })
})
