import { describe, expect, it } from 'vitest'

import { getSocialMeta } from '../../../app/utils/get-social-meta'

describe('getSocialMeta', () => {
  it('names the accounts on X and Mastodon as mootant.org does', () => {
    expect(
      getSocialMeta([
        { url: 'https://x.com/mootantjs', network: 'x' },
        { url: 'https://bsky.app/profile/mootant.org', network: 'bluesky' },
        { url: 'https://mastodon.social/@mootantjs', network: 'mastodon' },
        { url: 'https://github.com/mootantjs', network: 'github' },
      ]),
    ).toStrictEqual({
      fediverse: '@mootantjs@mastodon.social',
      twitter: '@mootantjs',
    })
  })

  it('names no account without links to X and Mastodon', () => {
    expect(
      getSocialMeta([
        { url: 'https://github.com/mootantjs', network: 'github' },
      ]),
    ).toStrictEqual({ fediverse: null, twitter: null })
  })

  it('keeps the server of a profile that another server shows', () => {
    expect(
      getSocialMeta([
        {
          url: 'https://mastodon.social/@plugin@example.org/',
          network: 'mastodon',
        },
        { url: 'https://x.com/@plugin/', network: 'x' },
      ]),
    ).toStrictEqual({ fediverse: '@plugin@example.org', twitter: '@plugin' })
  })

  it('names no account for addresses without one', () => {
    expect(
      getSocialMeta([
        { url: 'https://mastodon.social/about', network: 'mastodon' },
        { url: 'https://x.com/', network: 'x' },
      ]),
    ).toStrictEqual({ fediverse: null, twitter: null })
    expect(
      getSocialMeta([
        { url: 'https://mastodon.social/@', network: 'mastodon' },
      ]),
    ).toStrictEqual({ fediverse: null, twitter: null })
  })
})
