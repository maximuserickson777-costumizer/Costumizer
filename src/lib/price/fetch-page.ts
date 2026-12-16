import { lookup as dnsLookup } from 'node:dns/promises'
import { isIP, type LookupFunction } from 'node:net'
import { Agent, fetch as undiciFetch } from 'undici'
import { isPrivateAddress, validateFetchUrl } from './safe-url'

export type FetchPageResult =
  | { ok: true; html: string; finalUrl: URL }
  | { ok: false; reason: 'invalid_url' | 'fetch_failed' | 'timeout' }

export type FetchPageDeps = {
  fetchFn?: typeof fetch
  lookup?: (host: string, opts: { all: true }) => Promise<{ address: string; family: number }[]>
}

type LookupFn = NonNullable<FetchPageDeps['lookup']>

/**
 * A connect-time lookup for undici: resolves the host, rejects if any address is private, and hands
 * the vetted address to the socket so DNS cannot change between the check and the connection.
 */
export function createPinnedLookup(lookup: LookupFn): LookupFunction {
  return ((host: string, opts: { all?: boolean }, cb: (...args: unknown[]) => void) => {
    lookup(host, { all: true }).then(
      (addrs) => {
        if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) {
          cb(new Error('blocked address'))
        } else if (opts?.all) cb(null, addrs)
        else cb(null, addrs[0].address, addrs[0].family)
      },
      (err) => cb(err),
    )
  }) as LookupFunction
}

const MAX_BYTES = 3 * 1024 * 1024
const MAX_REDIRECTS = 3
const TIMEOUT_MS = 8000
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'

async function readCapped(res: Response): Promise<string> {
  if (!res.body) return ''
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  while (total < MAX_BYTES) {
    const { done, value } = await reader.read()
    if (done) break
    const room = MAX_BYTES - total
    const piece = value.length > room ? value.subarray(0, room) : value
    chunks.push(piece)
    total += piece.length
  }
  await reader.cancel().catch(() => {})
  return Buffer.concat(chunks).toString('utf8')
}

export async function fetchPage(url: URL, deps: FetchPageDeps = {}): Promise<FetchPageResult> {
  const lookup: LookupFn = deps.lookup ?? ((h, o) => dnsLookup(h, o))
  const fetchFn = deps.fetchFn ?? (undiciFetch as unknown as typeof fetch)
  const dispatcher = deps.fetchFn ? undefined : new Agent({ connect: { lookup: createPinnedLookup(lookup) } })
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    let current = url
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const checked = validateFetchUrl(current.href)
      if (!checked) return { ok: false, reason: 'invalid_url' }
      const host = checked.hostname.replace(/^\[|\]$/g, '')
      if (!isIP(host)) {
        const addrs = await lookup(host, { all: true })
        if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) return { ok: false, reason: 'invalid_url' }
      }
      const res = await fetchFn(checked, {
        redirect: 'manual',
        signal: controller.signal,
        ...(dispatcher ? { dispatcher } : {}),
        headers: { 'User-Agent': UA, 'Accept-Language': 'en-US', Accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
      })
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location')
        await res.body?.cancel().catch(() => {})
        if (!loc) return { ok: false, reason: 'fetch_failed' }
        try {
          current = new URL(loc, checked)
        } catch {
          return { ok: false, reason: 'invalid_url' }
        }
        continue
      }
      if (!res.ok) {
        await res.body?.cancel().catch(() => {})
        return { ok: false, reason: 'fetch_failed' }
      }
      return { ok: true, html: await readCapped(res), finalUrl: checked }
    }
    return { ok: false, reason: 'fetch_failed' }
  } catch (e) {
    if (controller.signal.aborted || (e instanceof Error && e.name === 'AbortError')) return { ok: false, reason: 'timeout' }
    return { ok: false, reason: 'fetch_failed' }
  } finally {
    clearTimeout(timer)
    void dispatcher?.close().catch(() => {})
  }
}
