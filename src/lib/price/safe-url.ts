import { isIP } from 'node:net'

function isPrivateV4(parts: number[]): boolean {
  const [a, b] = parts
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  )
}

/** Expand an IPv6 string into 8 16-bit groups, or null if malformed. */
function expandV6(ip: string): number[] | null {
  let s = ip.split('%')[0].toLowerCase()
  const dotted = s.match(/(\d+\.\d+\.\d+\.\d+)$/)
  if (dotted) {
    const o = dotted[1].split('.').map(Number)
    if (o.length !== 4 || o.some((n) => !(n >= 0 && n <= 255))) return null
    s = s.slice(0, -dotted[1].length) + ((o[0] << 8) | o[1]).toString(16) + ':' + ((o[2] << 8) | o[3]).toString(16)
  }
  const halves = s.split('::')
  if (halves.length > 2) return null
  const head = halves[0] ? halves[0].split(':') : []
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : []
  let groups: string[]
  if (halves.length === 2) {
    const missing = 8 - head.length - tail.length
    if (missing < 1) return null
    groups = [...head, ...Array(missing).fill('0'), ...tail]
  } else groups = head
  if (groups.length !== 8) return null
  const nums = groups.map((g) => (/^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : NaN))
  return nums.some(Number.isNaN) ? null : nums
}

/** True if the address is non-public. Unparseable input is treated as private (fail closed). */
export function isPrivateAddress(ip: string): boolean {
  const addr = ip.replace(/^\[|\]$/g, '')
  const kind = isIP(addr)
  if (kind === 4) return isPrivateV4(addr.split('.').map(Number))
  if (kind === 6) {
    const g = expandV6(addr)
    if (!g) return true
    if (g.every((x) => x === 0)) return true // ::
    if (g.slice(0, 7).every((x) => x === 0) && g[7] === 1) return true // ::1
    if ((g[0] & 0xfe00) === 0xfc00) return true // fc00::/7
    if ((g[0] & 0xffc0) === 0xfe80) return true // fe80::/10
    if (g[0] === 0xff00 || (g[0] & 0xff00) === 0xff00) return true // multicast
    const mapped = g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff
    const compat = g.slice(0, 6).every((x) => x === 0) // deprecated ::a.b.c.d
    if (mapped || compat) return isPrivateV4([g[6] >> 8, g[6] & 255, g[7] >> 8, g[7] & 255])
    return false
  }
  return true
}

export function validateFetchUrl(raw: string): URL | null {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (url.username || url.password) return null
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  if (!host) return null
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return null
  const bare = host.replace(/^\[|\]$/g, '')
  if (isIP(bare) && isPrivateAddress(bare)) return null
  return url
}
