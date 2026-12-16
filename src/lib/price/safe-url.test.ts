import { describe, it, expect } from 'vitest'
import { validateFetchUrl, isPrivateAddress } from './safe-url'

describe('validateFetchUrl', () => {
  it.each([
    'http://localhost:3000', 'http://127.0.0.1', 'http://192.168.1.5/x', 'http://10.0.0.1',
    'http://169.254.169.254/latest', 'http://[::1]/', 'file:///C:/x', 'ftp://a.com', 'not a url',
    'http://user:pw@example.com', 'http://foo.localhost/', 'http://printer.local/', 'http://db.internal/',
    'http://[::ffff:7f00:1]/', 'http://2130706433/', 'http://0x7f.1/',
  ])('rejects %s', (u) => expect(validateFetchUrl(u)).toBeNull())
  it('accepts public url', () => {
    expect(validateFetchUrl('https://www.amazon.com/dp/B000')?.hostname).toBe('www.amazon.com')
  })
  it('leaves DNS-resolved names to the DNS check', () => {
    expect(validateFetchUrl('http://127.0.0.1.nip.io/')).not.toBeNull()
  })
})

describe('isPrivateAddress', () => {
  it.each([
    '172.20.1.1', '0.1.2.3', '100.64.0.1', '224.0.0.1', '255.255.255.255', '::', '::1', 'fc00::1', 'fd12::1',
    'fe80::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:a00:1', '::ffff:c0a8:105',
  ])('private %s', (ip) => expect(isPrivateAddress(ip)).toBe(true))
  it.each(['172.32.0.1', '8.8.8.8', '2606:4700::1111', '::ffff:808:808'])('public %s', (ip) =>
    expect(isPrivateAddress(ip)).toBe(false))
  it('treats garbage as private', () => expect(isPrivateAddress('nope')).toBe(true))
})
