import { describe, expect, it } from 'vitest'

import {
  getSocialLinks,
  getAccounts,
} from '../../../core/project/get-social-links'

describe('getSocialLinks', () => {
  it('takes the links of mootant.org by default', () => {
    expect(getSocialLinks(undefined)).toStrictEqual([
      { url: 'https://x.com/mootantjs', network: 'x', title: 'X' },
      {
        url: 'https://bsky.app/profile/mootant.org',
        network: 'bluesky',
        title: 'Bluesky',
      },
      {
        url: 'https://mastodon.social/@mootantjs',
        network: 'mastodon',
        title: 'Mastodon',
      },
    ])
  })

  it('replaces the default links with the configured ones in a fixed order', () => {
    expect(
      getSocialLinks({
        github: 'https://github.com/mootantjs/plugin-react',
        x: 'https://x.com/example',
      }),
    ).toStrictEqual([
      { url: 'https://x.com/example', network: 'x', title: 'X' },
      {
        url: 'https://github.com/mootantjs/plugin-react',
        network: 'github',
        title: 'GitHub',
      },
    ])
  })

  it.each([false, {}] as const)('shows no links for %o', configured => {
    expect(getSocialLinks(configured)).toStrictEqual([])
  })
})

describe('getAccounts', () => {
  it('names the accounts of Mootant for its own packages', () => {
    expect(getAccounts(undefined, '@mootant/plugin-react')).toStrictEqual(
      getSocialLinks(undefined),
    )
  })

  it('names no accounts for another package with the default links', () => {
    expect(getAccounts(undefined, 'mootant-plugin-timers')).toStrictEqual([])
    expect(getAccounts(undefined, '@acme/mootant-plugin-vue')).toStrictEqual([])
  })

  it('names the configured links of any package', () => {
    let configured = { github: 'https://github.com/acme' }
    expect(getAccounts(configured, 'mootant-plugin-timers')).toStrictEqual([
      { url: 'https://github.com/acme', network: 'github', title: 'GitHub' },
    ])
    expect(getAccounts(false, '@mootant/plugin-react')).toStrictEqual([])
  })
})
