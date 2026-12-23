import { describe, expect, it } from 'vitest'

import { getRedirectsFile } from '../../../core/netlify/get-redirects-file'

describe('getRedirectsFile', () => {
  it('sends the host on Netlify to the site and the guide to its first page', () => {
    expect(
      getRedirectsFile({
        redirectedHosts: ['plugin-react.netlify.app'],
        site: 'https://react.mootant.org/',
        base: '/',
      }),
    ).toBe(
      [
        'https://plugin-react.netlify.app/* https://react.mootant.org/:splat 301!',
        '/guide /guide/getting-started 301',
        '',
      ].join('\n'),
    )
  })

  it('sends the guide to its first page under the base', () => {
    expect(
      getRedirectsFile({
        site: 'https://mootant.org/react/',
        redirectedHosts: [],
        base: '/react/',
      }),
    ).toBe('/guide /react/guide/getting-started 301\n')
  })

  it('redirects no host without the address of the site', () => {
    expect(
      getRedirectsFile({
        redirectedHosts: ['plugin-react.netlify.app'],
        site: null,
        base: '/',
      }),
    ).toBe('/guide /guide/getting-started 301\n')
  })
})
