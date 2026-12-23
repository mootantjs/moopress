import { describe, expect, it } from 'vitest'

import { isUrl } from '../../../core/project/is-url'

describe('isUrl', () => {
  it.each([
    'https://mootant.org',
    'https://cdn.usefathom.com/script.js',
    'http://localhost:4321/react/',
    'HTTPS://mootant.org',
    'https://[::1]:4321/',
  ])('accepts %s for HTTP and HTTPS', value => {
    expect(isUrl(value, ['https:', 'http:'])).toBe(true)
  })

  it.each([
    'https:mootant.org',
    'https:/mootant.org',
    'https:///mootant.org',
    String.raw`https:\\mootant.org`,
    ' https://mootant.org',
    'https://mootant org',
  ])('rejects %j, which a page does not link as it is', value => {
    expect(isUrl(value, ['https:', 'http:'])).toBe(false)
  })

  it.each([
    'http://mootant.org',
    'mailto:author@example.com',
    'cdn.usefathom.com/script.js',
    '/js/script.js',
    'https://',
    '',
  ])('rejects %s for HTTPS only', value => {
    expect(isUrl(value, ['https:'])).toBe(false)
  })
})
