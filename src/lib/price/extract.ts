import * as cheerio from 'cheerio'

export type PriceResult =
  | { ok: true; price: number; currency: string | null; title: string | null; image: string | null; store: string }
  | {
      ok: false
      reason: 'invalid_url' | 'blocked' | 'fetch_failed' | 'timeout' | 'no_price'
      title?: string | null
      image?: string | null
      store?: string
    }

export function parsePriceString(s: string): number | null {
  // Digits with optional single-space thousands groups ("1 299,00"), stopping at any other gap.
  const m = String(s ?? '').match(/\d+(?:[ \u00a0]\d{3}(?![\d]))*(?:[.,]\d+)*(?:[.,]\d+)*/)
  if (!m) return null
  let t = m[0].replace(/[\s\u00a0]/g, '').replace(/[.,]+$/, '')
  const lastDot = t.lastIndexOf('.')
  const lastComma = t.lastIndexOf(',')
  if (lastDot >= 0 && lastComma >= 0) {
    const dec = lastDot > lastComma ? '.' : ','
    const grp = dec === '.' ? ',' : '.'
    t = t.split(grp).join('').replace(dec, '.')
  } else if (lastComma >= 0 || lastDot >= 0) {
    const sep = lastComma >= 0 ? ',' : '.'
    const parts = t.split(sep)
    if (parts.length > 2) t = parts.join('') // repeated separator = grouping
    else if (parts[1].length === 3 && parts[0].length >= 1 && parts[0] !== '0') t = parts.join('') // 1,299 → grouping
    else t = parts.join('.')
  }
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? n : null
}

export function parseShopifyProductJson(json: unknown): number | null {
  if (!json || typeof json !== 'object') return null
  const p = (json as { price?: unknown }).price
  const n = typeof p === 'number' ? p : typeof p === 'string' && p.trim() !== '' ? Number(p) : NaN
  return Number.isFinite(n) && n >= 0 ? Math.round(n) / 100 : null
}

export function storeFromUrl(url: string): string {
  let host: string
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return url
  }
  if (/(^|\.)amazon\./.test(host)) return 'Amazon'
  if (/(^|\.)etsy\.com$/.test(host)) return 'Etsy'
  if (/(^|\.)aliexpress\./.test(host)) return 'AliExpress'
  if (/(^|\.)ebay\./.test(host)) return 'eBay'
  if (/(^|\.)temu\.com$/.test(host)) return 'Temu'
  return host
}

type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v)
const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : v == null ? [] : [v])

function hasType(node: Json, type: string): boolean {
  return asArray(node['@type']).some((t) => t === type)
}

function collectNodes(v: unknown, out: Json[]) {
  if (Array.isArray(v)) v.forEach((x) => collectNodes(x, out))
  else if (isObj(v)) {
    out.push(v)
    if (v['@graph']) collectNodes(v['@graph'], out)
  }
}

function num(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? v : null
  if (typeof v === 'string') {
    const t = v.trim()
    // Machine format (JSON-LD / meta): "1.299" is 1.299, not 1299.
    return /^\d+(\.\d+)?$/.test(t) ? Number(t) : parsePriceString(t)
  }
  return null
}

function offerPrice(offers: unknown): { price: number; currency: string | null } | null {
  for (const o of asArray(offers)) {
    if (!isObj(o)) continue
    const p = num(o.price) ?? num(o.lowPrice) ?? num((o.priceSpecification as Json | undefined)?.price) ?? offerPrice(o.offers)?.price ?? null
    if (p != null) {
      const cur = o.priceCurrency ?? (o.priceSpecification as Json | undefined)?.priceCurrency
      const nested = typeof cur === 'string' ? cur : offerPrice(o.offers)?.currency ?? null
      return { price: p, currency: nested }
    }
  }
  return null
}

function imageOf(v: unknown): string | null {
  for (const i of asArray(v)) {
    if (typeof i === 'string' && i) return i
    if (isObj(i) && typeof i.url === 'string') return i.url
  }
  return null
}

const clean = (s: string | undefined | null) => (s ?? '').replace(/\s+/g, ' ').trim() || null

export function extractPrice(html: string, pageUrl: string): PriceResult {
  const store = storeFromUrl(pageUrl)
  if (/\/errors\/validateCaptcha|Enter the characters you see below|Robot Check/i.test(html)) {
    return { ok: false, reason: 'blocked', store }
  }
  const $ = cheerio.load(html)

  const products: Json[] = []
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const nodes: Json[] = []
      collectNodes(JSON.parse($(el).text()), nodes)
      products.push(...nodes.filter((n) => hasType(n, 'Product')))
    } catch {
      /* ignore broken JSON-LD */
    }
  })
  const ldProduct = products.find((p) => offerPrice(p.offers)) ?? products[0]

  const og = (p: string) => clean($(`meta[property="${p}"], meta[name="${p}"]`).first().attr('content'))
  const title =
    clean(typeof ldProduct?.name === 'string' ? ldProduct.name : null) ??
    og('og:title') ??
    clean($('title').first().text())
  const image = imageOf(ldProduct?.image) ?? og('og:image')

  let found: { price: number; currency: string | null } | null = ldProduct ? offerPrice(ldProduct.offers) : null

  if (!found) {
    for (const ns of ['product', 'og']) {
      const p = num(og(`${ns}:price:amount`))
      if (p != null) {
        found = { price: p, currency: og(`${ns}:price:currency`) }
        break
      }
    }
  }
  if (!found) {
    const el = $('[itemprop="price"]').first()
    if (el.length) {
      const p = num(el.attr('content') ?? el.text())
      if (p != null) {
        const cur = clean($('[itemprop="priceCurrency"]').first().attr('content') ?? $('[itemprop="priceCurrency"]').first().text())
        found = { price: p, currency: cur }
      }
    }
  }
  if (!found) {
    for (const sel of ['#corePrice_feature_div .a-offscreen', '.a-price .a-offscreen', '#priceblock_ourprice']) {
      const p = num($(sel).first().text())
      if (p != null) {
        found = { price: p, currency: null }
        break
      }
    }
  }

  if (!found) return { ok: false, reason: 'no_price', title, image, store }
  const cleanTitle = store === 'Amazon' ? clean($('#productTitle').text()) ?? title : title
  return { ok: true, price: found.price, currency: found.currency, title: cleanTitle, image, store }
}
