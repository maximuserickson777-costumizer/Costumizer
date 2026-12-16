import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { extractPrice, parsePriceString, parseShopifyProductJson, storeFromUrl } from './extract'

const fx = (n: string) => readFileSync(join(process.cwd(), 'tests/fixtures/price', n), 'utf8')
const U = 'https://shop.example.com/p/1'

describe('parsePriceString', () => {
  it.each([
    ['$1,299.99', 1299.99], ['€12,50', 12.5], ['1.299,00 €', 1299], ['CA$ 45', 45], ['free', null], ['$19.99 10 left', 19.99], ['1 299,00 �', 1299], ['', null],
  ])('%s', (s, n) => expect(parsePriceString(s)).toBe(n))
})

describe('extractPrice', () => {
  it('json-ld product', () =>
    expect(extractPrice(fx('jsonld-product.html'), U)).toEqual({
      ok: true, price: 24.99, currency: 'USD', title: 'Foam Sword', image: 'https://cdn.example.com/sword.jpg', store: 'shop.example.com',
    }))
  it('json-ld graph', () => {
    const r = extractPrice(fx('jsonld-graph.html'), U)
    expect(r).toMatchObject({ ok: true, price: 31.5, currency: 'EUR', title: 'Wig', image: 'https://cdn.example.com/wig.jpg' })
  })
  it('json-ld aggregate', () => {
    const r = extractPrice(fx('jsonld-aggregate.html'), U)
    expect(r).toMatchObject({ ok: true, price: 9.5, currency: 'CAD', image: 'https://cdn.example.com/armor.jpg' })
  })
  it('meta tags', () =>
    expect(extractPrice(fx('meta-tags.html'), U)).toMatchObject({ ok: true, price: 12, currency: 'GBP', title: 'Cape' }))
  it('itemprop', () => expect(extractPrice(fx('itemprop.html'), U)).toMatchObject({ ok: true, price: 7.25 }))
  it('amazon', () =>
    expect(extractPrice(fx('amazon.html'), 'https://www.amazon.com/dp/B000')).toMatchObject({ ok: true, price: 19.99, store: 'Amazon' }))
  it('captcha', () => expect(extractPrice(fx('amazon-captcha.html'), 'https://www.amazon.com/dp/B000')).toMatchObject({ ok: false, reason: 'blocked' }))
  it('no price', () =>
    expect(extractPrice(fx('no-price.html'), U)).toMatchObject({ ok: false, reason: 'no_price', title: 'Just A Page' }))
  it('broken json-ld falls back to meta', () =>
    expect(extractPrice(fx('broken-jsonld.html'), U)).toMatchObject({ ok: true, price: 15.4, currency: 'USD' }))
})

describe('machine-format prices', () => {
  it('json-ld "1.299" is 1.299', () => {
    const h = '<script type="application/ld+json">{"@type":"Product","offers":{"price":"1.299","priceCurrency":"USD"}}</script>'
    expect(extractPrice(h, U)).toMatchObject({ ok: true, price: 1.299 })
  })
})

describe('parseShopifyProductJson', () => {
  it('cents to dollars', () => expect(parseShopifyProductJson({ price: 4599 })).toBe(45.99))
  it('empty', () => expect(parseShopifyProductJson({})).toBeNull())
  it('non-object', () => expect(parseShopifyProductJson(null)).toBeNull())
})

describe('storeFromUrl', () => {
  it.each([
    ['https://www.etsy.com/listing/1', 'Etsy'], ['https://shop.example.co/p', 'shop.example.co'],
    ['https://www.amazon.co.uk/dp/1', 'Amazon'], ['https://www.aliexpress.us/item/1', 'AliExpress'],
    ['https://www.ebay.com/itm/1', 'eBay'], ['https://www.temu.com/x', 'Temu'],
  ])('%s', (u, n) => expect(storeFromUrl(u)).toBe(n))
})
