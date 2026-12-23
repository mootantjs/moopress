import { describe, expect, it } from 'vitest'

import { getManifest } from '../../../app/utils/get-manifest'

describe('getManifest', () => {
  it('writes the names of the site and its icons under the base', () => {
    let manifest = getManifest({
      description: 'Mutators for "quoted" code',
      siteName: 'Mootant Timers Plugin',
      title: 'Timers Plugin',
      base: '/docs/',
    })

    /* eslint-disable camelcase -- the manifest names its fields in snake case */
    expect(JSON.parse(manifest)).toStrictEqual({
      icons: [
        {
          src: '/docs/icon-192.png',
          purpose: 'any maskable',
          type: 'image/png',
          sizes: '192x192',
        },
        {
          src: '/docs/icon-512.png',
          purpose: 'any maskable',
          type: 'image/png',
          sizes: '512x512',
        },
      ],
      description: 'Mutators for "quoted" code',
      name: 'Mootant Timers Plugin',
      background_color: '#16171b',
      short_name: 'Timers Plugin',
      theme_color: '#16171b',
      display: 'standalone',
      start_url: '/docs/',
    })
    /* eslint-enable camelcase */
    expect(manifest).toMatch(/^\{\n {2}"[\s\S]*\n\}\n$/u)
  })
})
