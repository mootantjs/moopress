import { describe, expect, it } from 'vitest'

import { getRobotsText } from '../../../app/utils/get-robots-text'

describe('getRobotsText', () => {
  it('allows every crawler and points to the sitemap of the site', () => {
    expect(getRobotsText('https://example.mootant.org/', '/')).toBe(
      [
        'User-agent: *',
        'Allow: /',
        'Content-Signal: ai-train=yes, search=yes, ai-input=yes',
        '',
        'Host: example.mootant.org',
        'Sitemap: https://example.mootant.org/sitemap-index.xml',
        '',
      ].join('\n'),
    )
  })

  it('finds the sitemap under the base', () => {
    expect(getRobotsText('https://plugins.mootant.org/', '/react/')).toContain(
      'Sitemap: https://plugins.mootant.org/react/sitemap-index.xml\n',
    )
  })

  it('leaves out the host and the sitemap without an address of the site', () => {
    expect(getRobotsText(null, '/docs/')).toBe(
      [
        'User-agent: *',
        'Allow: /',
        'Content-Signal: ai-train=yes, search=yes, ai-input=yes',
        '',
      ].join('\n'),
    )
  })
})
