import { describe, expect, it } from 'vitest'

import { getHeadersFile } from '../../../core/netlify/get-headers-file'

describe('getHeadersFile', () => {
  it('writes the rules of mootant.org for a site at the root', () => {
    expect(
      getHeadersFile({
        icons: ['apple-touch-icon.png', 'favicon-dark.svg'],
        fathom: 'https://cdn.usefathom.com',
        host: 'react.mootant.org',
        base: '/',
      }),
    ).toBe(
      [
        '/*',
        "  Content-Security-Policy: default-src 'self'; script-src 'self' https://cdn.usefathom.com 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self' https://cdn.usefathom.com; img-src 'self' data: https:; media-src 'self' https:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none';",
        '  Strict-Transport-Security: max-age=63072000; includeSubDomains; preload;',
        '  X-Content-Type-Options: nosniff',
        '  Referrer-Policy: strict-origin-when-cross-origin',
        '  Cross-Origin-Opener-Policy: same-origin',
        '',
        '/',
        '  Link: </llms.txt>; rel="describedby"; type="text/plain"',
        '  Link: </index.md>; rel="alternate"; type="text/markdown"',
        '  Link: </guide/getting-started>; rel="service-doc"; type="text/html"',
        '  Vary: Accept',
        '',
        '/404',
        '  Vary: Accept',
        '',
        '/community',
        '  Vary: Accept',
        '',
        '/community/*',
        '  Vary: Accept',
        '',
        '/guide/*',
        '  Vary: Accept',
        '',
        '/mutators',
        '  Vary: Accept',
        '',
        '/mutators/*',
        '  Vary: Accept',
        '',
        '/*.md',
        '  X-Robots-Tag: noindex',
        '',
        '/_astro/*',
        '  cache-control: max-age=31536000, immutable',
        '',
        '/apple-touch-icon.png',
        '  cache-control: max-age=86400',
        '',
        '/favicon-dark.svg',
        '  cache-control: max-age=86400',
        '',
        '/manifest.webmanifest',
        '  Content-Type: application/manifest+json',
        '  cache-control: max-age=86400',
        '',
      ].join('\n'),
    )
  })

  it('starts the links of the home page with the base, not the rules', () => {
    let file = getHeadersFile({
      host: 'mootant.org',
      base: '/react/',
      fathom: null,
      icons: [],
    })

    expect(file).toContain(
      "script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self'; img-src 'self' data: https:; media-src 'self' https:; object-src",
    )
    expect(file).toContain(
      [
        '',
        '/',
        '  Link: </react/llms.txt>; rel="describedby"; type="text/plain"',
        '  Link: </react/index.md>; rel="alternate"; type="text/markdown"',
        '  Link: </react/guide/getting-started>; rel="service-doc"; type="text/html"',
        '  Vary: Accept',
        '',
      ].join('\n'),
    )
    expect(file.split('\n').filter(line => line.startsWith('/'))).toStrictEqual(
      [
        '/*',
        '/',
        '/404',
        '/community',
        '/community/*',
        '/guide/*',
        '/mutators',
        '/mutators/*',
        '/*.md',
        '/_astro/*',
        '/manifest.webmanifest',
      ],
    )
  })

  it.each([
    ['mootant.org', 'max-age=63072000; includeSubDomains; preload;'],
    ['react.mootant.org', 'max-age=63072000; includeSubDomains; preload;'],
    ['timers.example.com', 'max-age=63072000'],
    ['my-mootant.org', 'max-age=63072000'],
    ['mootant.org.example.com', 'max-age=63072000'],
    [null, 'max-age=63072000'],
  ])(
    'asks for HTTPS on the subdomains only of mootant.org: %s',
    (host, value) => {
      let file = getHeadersFile({ fathom: null, icons: [], base: '/', host })

      expect(file).toContain(`\n  Strict-Transport-Security: ${value}\n`)
    },
  )
})
