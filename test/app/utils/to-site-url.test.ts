import { describe, expect, it } from 'vitest'

import { toSiteUrl } from '../../../app/utils/to-site-url'

describe('toSiteUrl', () => {
  it('keeps the path when the address of the site is unknown', () => {
    expect(toSiteUrl('/docs/mutators/timer-delay.md', null)).toBe(
      '/docs/mutators/timer-delay.md',
    )
  })

  it('makes the path absolute on the site', () => {
    expect(
      toSiteUrl('/mutators/await-removal.md', 'https://example.mootant.org/'),
    ).toBe('https://example.mootant.org/mutators/await-removal.md')
  })

  it('takes the path with the base from the root of the host', () => {
    expect(
      toSiteUrl('/react/index.md', 'https://plugins.mootant.org/react/'),
    ).toBe('https://plugins.mootant.org/react/index.md')
  })
})
