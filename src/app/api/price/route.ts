import { createClient } from '@/lib/supabase/server'
import { extractPrice, parseShopifyProductJson, storeFromUrl, type PriceResult } from '@/lib/price/extract'
import { fetchPage } from '@/lib/price/fetch-page'
import { safeHref } from '@/lib/safe-href'
import { validateFetchUrl } from '@/lib/price/safe-url'

export const dynamic = 'force-dynamic'

const fail = (reason: 'invalid_url' | 'fetch_failed' | 'timeout' | 'blocked' | 'no_price'): PriceResult => ({ ok: false, reason })

export async function POST(request: Request): Promise<Response> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return Response.json({ ok: false, reason: 'unauthorized' }, { status: 401 })

    const body = (await request.json().catch(() => null)) as { url?: unknown } | null
    const url = typeof body?.url === 'string' ? validateFetchUrl(safeHref(body.url) ?? '') : null
    if (!url) return Response.json(fail('invalid_url'))

    const page = await fetchPage(url)
    if (!page.ok) return Response.json({ ...fail(page.reason), store: storeFromUrl(url.href) })

    let result = extractPrice(page.html, page.finalUrl.href)
    if (!result.ok && result.reason === 'no_price' && page.html.includes('Shopify')) {
      const js = await fetchPage(new URL(page.finalUrl.origin + page.finalUrl.pathname + '.js'))
      if (js.ok) {
        try {
          const price = parseShopifyProductJson(JSON.parse(js.html))
          if (price != null) {
            result = { ok: true, price, currency: null, title: result.title ?? null, image: result.image ?? null, store: storeFromUrl(page.finalUrl.href) }
          }
        } catch {
          /* not JSON */
        }
      }
    }
    return Response.json(result)
  } catch {
    return Response.json(fail('fetch_failed'))
  }
}
